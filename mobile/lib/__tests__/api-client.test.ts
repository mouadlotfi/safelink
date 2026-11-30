/// <reference types="bun" />
import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

const storage = new Map<string, string>();

mock.module("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => storage.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      storage.set(key, value);
    },
    removeItem: async (key: string) => {
      storage.delete(key);
    },
  },
}));

const { resetSettings, saveSettings } = await import("../settings");
const { cleanUrl, fetchAlternativeFrontend, fetchStats } = await import("../api-client");

const originalFetch = globalThis.fetch;

describe("api-client", () => {
  beforeEach(async () => {
    storage.clear();
    await resetSettings();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test("cleanUrl posts to configured server and deduplicates inflight calls", async () => {
    let calls = 0;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls += 1;
      expect(String(input)).toBe("https://safelink.mouadlotfi.com/api/clean");
      expect(init?.method).toBe("POST");
      return new Response(
        JSON.stringify({
          original: "https://example.com/?utm_source=x",
          cleaned: "https://example.com/",
          wasExpanded: false,
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }) as unknown as typeof fetch;

    const [first, second] = await Promise.all([
      cleanUrl("https://example.com/?utm_source=x"),
      cleanUrl("https://example.com/?utm_source=x"),
    ]);

    expect(calls).toBe(1);
    expect(first.cleaned).toBe("https://example.com/");
    expect(second.cleaned).toBe("https://example.com/");
  });

  test("respects custom server URL and x-api-key header", async () => {
    await saveSettings({
      apiBaseUrl: "https://custom.safelink.test/",
      apiKey: "secret-key",
    });

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://custom.safelink.test/api/stats");
      const headers = init?.headers as Record<string, string>;
      expect(headers["x-api-key"]).toBe("secret-key");
      return new Response(JSON.stringify({ linksCleaned: 42 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as unknown as typeof fetch;

    const stats = await fetchStats();
    expect(stats.linksCleaned).toBe(42);
  });

  test("surfaces API error messages from JSON error responses", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
        status: 429,
        headers: { "content-type": "application/json" },
      })) as unknown as typeof fetch;

    await expect(fetchAlternativeFrontend("https://example.com")).rejects.toThrow(
      "Rate limit exceeded"
    );
  });

  test("rejects HTTP 200 responses that are not JSON objects", async () => {
    globalThis.fetch = (async () =>
      new Response("<html>Captive portal</html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      })) as unknown as typeof fetch;

    await expect(cleanUrl("https://example.com")).rejects.toThrow(
      "Unexpected non-JSON response from server"
    );
  });
});
