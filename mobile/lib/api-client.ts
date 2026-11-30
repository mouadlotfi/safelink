import { readSettings } from "./settings";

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

const REQUEST_TIMEOUT_MS = 45_000;
const inflight = new Map<string, Promise<unknown>>();

const fetchJson = async <T extends JsonValue>(
  path: string,
  init: RequestInit = {}
): Promise<T> => {
  const { apiBaseUrl, apiKey } = await readSettings();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string> | undefined),
  };
  if (apiKey) {
    headers["x-api-key"] = apiKey;
  }

  try {
    const response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });
    const contentType = response.headers.get("content-type") ?? "";
    const payload = contentType.includes("application/json")
      ? await response.json()
      : null;

    if (!response.ok) {
      const message =
        typeof payload === "object" && payload && "error" in payload
          ? String(payload.error)
          : response.statusText;
      throw new Error(message || `Request failed (${response.status})`);
    }

    if (!payload || typeof payload !== "object") {
      throw new Error("Unexpected non-JSON response from server");
    }

    return payload as T;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Request timed out while contacting Safelink");
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
};

const withInflight = <T>(key: string, factory: () => Promise<T>): Promise<T> => {
  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const promise = factory().finally(() => inflight.delete(key));
  inflight.set(key, promise as Promise<unknown>);
  return promise;
};

/** Clean tracking parameters and expand short links for a single URL. */
export const cleanUrl = async (url: string): Promise<CleanApiResponse> =>
  withInflight(`clean:${url}`, () =>
    fetchJson<CleanApiResponse>("/api/clean", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    })
  );

/** Look up a privacy-friendly alternative frontend for a single URL. */
export const fetchAlternativeFrontend = async (
  url: string
): Promise<AlternativeApiResponse> =>
  withInflight(`alt:${url}`, () =>
    fetchJson<AlternativeApiResponse>("/api/alt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    })
  );

/** Fetch the site-wide cleaned links counter from the Safelink server. */
export const fetchStats = async (): Promise<StatsApiResponse> =>
  fetchJson<StatsApiResponse>("/api/stats");
