import { NextRequest, NextResponse } from "next/server";
import { createRateLimiter } from "@/lib/rate-limit";

export const MAX_URL_LENGTH = 8192;

const PUBLIC_RATE_LIMIT = 60;
const KEYED_RATE_LIMIT = 600;
const RATE_LIMIT_WINDOW_MS = 60_000;

// Proxy headers are only trustworthy when a reverse proxy/CDN we control sets
// or appends them. Without that, a direct client can spoof x-real-ip or
// x-forwarded-for and rotate its rate-limit bucket at will.
const TRUST_PROXY_HEADERS = process.env.SAFELINK_TRUST_PROXY === "1";

const apiKeySet = new Set(
  (process.env.API_KEYS ?? "")
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean)
);

const publicLimiter = createRateLimiter(PUBLIC_RATE_LIMIT, RATE_LIMIT_WINDOW_MS);
const keyedLimiter = createRateLimiter(KEYED_RATE_LIMIT, RATE_LIMIT_WINDOW_MS);

const rateLimitResponse = (retryAfterSeconds: number): NextResponse =>
  NextResponse.json(
    { error: "Rate limit exceeded" },
    {
      status: 429,
      headers: { ...CORS_HEADERS, "Retry-After": String(retryAfterSeconds) }
    }
  );

export const getClientIp = (request: NextRequest): string => {
  if (!TRUST_PROXY_HEADERS) {
    return "unknown";
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  const hops = forwardedFor
    ?.split(",")
    .map((hop) => hop.trim())
    .filter(Boolean);

  if (!hops || hops.length === 0) {
    return "unknown";
  }

  return hops[hops.length - 1];
};

export function enforceRateLimit(request: NextRequest): NextResponse | null {
  const apiKey = request.headers.get("x-api-key")?.trim();

  if (apiKey) {
    if (!apiKeySet.has(apiKey)) {
      return errorResponse("Invalid API key", 401);
    }
    const result = keyedLimiter(apiKey);
    return result.allowed ? null : rateLimitResponse(result.retryAfterSeconds);
  }

  const result = publicLimiter(`ip:${getClientIp(request)}`);
  return result.allowed ? null : rateLimitResponse(result.retryAfterSeconds);
}

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*"
};

export const OPTIONS_HEADERS = {
  ...CORS_HEADERS,
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key",
  "Access-Control-Max-Age": "86400"
};

export const errorResponse = (message: string, status: number): NextResponse =>
  NextResponse.json({ error: message }, { status, headers: CORS_HEADERS });

// 64 KiB covers an 8,192-char URL JSON-escaped at up to 6 bytes per character.
export const MAX_REQUEST_BODY_BYTES = 64 * 1024;

const BODY_TOO_LARGE_MESSAGE = "Request body too large";

export const readJsonBody = async (
  request: NextRequest
): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse }> => {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const declaredLength = Number(contentLength);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BODY_BYTES) {
      return { ok: false, response: errorResponse(BODY_TOO_LARGE_MESSAGE, 413) };
    }
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return { ok: false, response: errorResponse("Invalid JSON in request body", 400) };
  }

  const decoder = new TextDecoder();
  let text = "";
  let receivedBytes = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      receivedBytes += value.byteLength;
      if (receivedBytes > MAX_REQUEST_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, response: errorResponse(BODY_TOO_LARGE_MESSAGE, 413) };
      }

      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } catch {
    return { ok: false, response: errorResponse("Invalid JSON in request body", 400) };
  }

  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, response: errorResponse("Invalid JSON in request body", 400) };
  }
};

export const successResponse = (body: unknown): NextResponse =>
  NextResponse.json(body, {
    headers: {
      ...CORS_HEADERS,
      "Cache-Control": "no-store, no-cache, must-revalidate"
    }
  });

export const serviceErrorResponse = (error: unknown, fallback: string): NextResponse => {
  if (
    error instanceof Error &&
    "status" in error &&
    typeof error.status === "number" &&
    error.status >= 400 &&
    error.status < 600
  ) {
    return errorResponse(error.message, error.status);
  }
  return errorResponse(error instanceof Error ? error.message : fallback, 500);
};

export type UrlSource = "query" | "body";

export const validateUrl = (candidate: string | null, source: UrlSource): string | NextResponse => {
  if (!candidate) {
    const message = source === "query" ? "Missing 'url' query parameter" : "Missing 'url' string in request body";
    return errorResponse(message, 400);
  }

  if (candidate.length > MAX_URL_LENGTH) {
    return errorResponse(`URL exceeds maximum length of ${MAX_URL_LENGTH} characters`, 400);
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return errorResponse("Only HTTP and HTTPS URLs are supported", 400);
    }
  } catch {
    return errorResponse("Invalid URL format", 400);
  }

  return candidate;
};
