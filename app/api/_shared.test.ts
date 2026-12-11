import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

import {
  MAX_REQUEST_BODY_BYTES,
  MAX_URL_LENGTH,
  OPTIONS_HEADERS,
  readJsonBody,
  validateUrl
} from "./_shared";

const postJson = (body: string) =>
  new NextRequest("http://localhost:3000/api/clean", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body
  });

describe("validateUrl", () => {
  it("accepts HTTP and HTTPS URLs", () => {
    expect(validateUrl("https://example.com/article", "query")).toBe(
      "https://example.com/article"
    );
    expect(validateUrl("http://example.com", "body")).toBe("http://example.com");
  });

  it("rejects file and javascript URLs", () => {
    const file = validateUrl("file:///etc/passwd", "body");
    expect(file).toBeInstanceOf(NextResponse);
    expect((file as NextResponse).status).toBe(400);

    const script = validateUrl("javascript:alert(1)", "body");
    expect(script).toBeInstanceOf(NextResponse);
    expect((script as NextResponse).status).toBe(400);
  });

  it("rejects URLs longer than the character limit", () => {
    const oversized = `https://example.com/${"a".repeat(MAX_URL_LENGTH)}`;
    const result = validateUrl(oversized, "query");

    expect(oversized.length).toBeGreaterThan(MAX_URL_LENGTH);
    expect(result).toBeInstanceOf(NextResponse);
    expect((result as NextResponse).status).toBe(400);
  });

  it("rejects missing and malformed URLs", () => {
    expect(validateUrl(null, "query")).toBeInstanceOf(NextResponse);
    expect(validateUrl("not a url", "body")).toBeInstanceOf(NextResponse);
  });
});

describe("readJsonBody", () => {
  it("parses a small JSON body", async () => {
    const result = await readJsonBody(postJson(JSON.stringify({ url: "https://example.com" })));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.body).toEqual({ url: "https://example.com" });
    }
  });

  it("accepts an 18 KiB Unicode JSON body", async () => {
    // 6,000 CJK characters are 3 bytes each, so the JSON body is roughly
    // 18 KiB: over the old 16 KiB cap but well within MAX_URL_LENGTH.
    const body = JSON.stringify({ url: `https://example.com/${"漢".repeat(6000)}` });
    const bodyBytes = Buffer.byteLength(body, "utf8");
    expect(bodyBytes).toBeGreaterThan(16 * 1024);
    expect(bodyBytes).toBeLessThan(MAX_REQUEST_BODY_BYTES);

    const result = await readJsonBody(postJson(body));

    expect(result.ok).toBe(true);
  });

  it("returns 413 for a body over the cap", async () => {
    const body = "x".repeat(MAX_REQUEST_BODY_BYTES + 1024);
    const result = await readJsonBody(postJson(body));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(413);
    }
  });

  it("returns 400 for invalid JSON", async () => {
    const result = await readJsonBody(postJson("{not json"));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(400);
    }
  });
});

describe("CORS preflight", () => {
  it("advertises the documented X-API-Key header", () => {
    expect(OPTIONS_HEADERS["Access-Control-Allow-Headers"].toLowerCase()).toContain(
      "x-api-key"
    );
  });
});

describe("enforceRateLimit", () => {
  const originalTrustProxy = process.env.SAFELINK_TRUST_PROXY;

  afterEach(() => {
    if (originalTrustProxy === undefined) {
      delete process.env.SAFELINK_TRUST_PROXY;
    } else {
      process.env.SAFELINK_TRUST_PROXY = originalTrustProxy;
    }
    vi.resetModules();
  });

  it("allows 60 public calls and returns 429 with Retry-After on the 61st", async () => {
    process.env.SAFELINK_TRUST_PROXY = "1";
    vi.resetModules();

    // Fresh module so the limiter state and proxy setting start clean.
    const { enforceRateLimit } = await import("./_shared");
    const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;
    const limitedRequest = () =>
      new NextRequest("http://localhost:3000/api/stats", {
        headers: { "x-real-ip": ip }
      });

    for (let i = 0; i < 60; i += 1) {
      expect(enforceRateLimit(limitedRequest())).toBeNull();
    }

    const blocked = enforceRateLimit(limitedRequest());
    expect(blocked).toBeInstanceOf(NextResponse);
    expect(blocked?.status).toBe(429);
    expect(Number(blocked?.headers.get("retry-after"))).toBeGreaterThanOrEqual(1);
  });
});
