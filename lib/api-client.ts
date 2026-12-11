import { getBackendBaseUrl } from "@/lib/preferences";

export type CleanApiResponse = {
  original: string;
  expanded?: string;
  cleaned: string;
  wasExpanded: boolean;
};

export type AlternativeApiResponse = {
  original: string;
  expanded?: string;
  cleaned: string;
  service?: string;
  alternative: string | null;
  isCustomFrontend: boolean;
};

export type StatsApiResponse = {
  linksCleaned: number;
};

type JsonPrimitive = string | number | boolean | null;
type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

const inflight = new Map<string, Promise<unknown>>();
const REQUEST_TIMEOUT_MS = 50_000;

const fetchJson = async <T extends JsonValue>(input: RequestInfo, init?: RequestInit): Promise<T> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(input, { ...init, signal: controller.signal });
    const contentType = response.headers.get("content-type") ?? "";
    const payload = contentType.includes("application/json") ? await response.json() : null;

    if (!response.ok) {
      const directMessage =
        typeof payload === "object" && payload && !Array.isArray(payload)
          ? [payload.error, payload.detail].find((value): value is string => typeof value === "string")
          : null;
      throw new Error(directMessage || response.statusText || "Request failed");
    }

    return payload as T;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("Request timed out");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
};

const withInflight = <T>(key: string, factory: () => Promise<T>): Promise<T> => {
  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const promise = factory().finally(() => inflight.delete(key));

  inflight.set(key, promise as Promise<unknown>);
  return promise;
};

const backendPath = (path: string, backendUrl: string): string =>
  backendUrl ? `${backendUrl}${path}` : path;

export const cleanUrl = async (url: string): Promise<CleanApiResponse> => {
  const backendUrl = getBackendBaseUrl();
  return withInflight(`clean:${backendUrl}:${url}`, () =>
    fetchJson<CleanApiResponse>(backendPath("/api/clean", backendUrl), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url })
    })
  );
};

export const fetchAlternativeFrontend = async (url: string): Promise<AlternativeApiResponse> => {
  const backendUrl = getBackendBaseUrl();
  return withInflight(`alt:${backendUrl}:${url}`, () =>
    fetchJson<AlternativeApiResponse>(backendPath("/api/alt", backendUrl), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url })
    })
  );
};

export const fetchStats = async (): Promise<StatsApiResponse> =>
  fetchJson<StatsApiResponse>(backendPath("/api/stats", getBackendBaseUrl()));
