import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cleanUrl, fetchAlternativeFrontend, fetchStats } from "./api-client";
import { writeSettings } from "./preferences";

const fetchMock = vi.fn();

const response = (body: unknown, status = 200): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    statusText: status >= 400 ? "Bad Request" : "OK",
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => body,
  }) as Response;

const cleanBody = (url: string) => ({ original: url, cleaned: url, wasExpanded: false });
const altBody = (url: string) => ({
  original: url,
  cleaned: url,
  alternative: null,
  isCustomFrontend: false,
});

beforeEach(() => {
  localStorage.clear();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("api client backend routing", () => {
  it("uses the site proxy by default", async () => {
    const url = "https://default-proxy.example/?utm_source=x";
    fetchMock.mockImplementation(async () => response(cleanBody(url)));

    await cleanUrl(url);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/clean",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ url }) })
    );
  });

  it("calls a configured backend directly for clean, alt and stats", async () => {
    const url = "https://custom-backend.example/?utm_source=x";
    writeSettings({ backendUrl: "https://backend.example", statsSource: "global" });
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const path = String(input);
      if (path.endsWith("/api/stats")) {
        return response({ linksCleaned: 7 });
      }
      if (path.endsWith("/api/alt")) {
        return response(altBody(url));
      }
      return response(cleanBody(url));
    });

    await cleanUrl(url);
    await fetchAlternativeFrontend(url);
    const stats = await fetchStats();

    expect(fetchMock.mock.calls.map(([input]) => input)).toEqual([
      "https://backend.example/api/clean",
      "https://backend.example/api/alt",
      "https://backend.example/api/stats",
    ]);
    expect(stats.linksCleaned).toBe(7);
  });

  it("surfaces a direct backend detail error", async () => {
    writeSettings({ backendUrl: "https://backend.example", statsSource: "global" });
    fetchMock.mockResolvedValue(response({ detail: "bad url" }, 400));

    await expect(cleanUrl("https://bad.example/")).rejects.toThrow("bad url");
  });

  it("times out a backend that never responds", async () => {
    vi.useFakeTimers();
    try {
      fetchMock.mockImplementation(
        (_input, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const error = new Error("aborted");
              error.name = "AbortError";
              reject(error);
            });
          })
      );

      const request = cleanUrl("https://hung.example/");
      const assertion = expect(request).rejects.toThrow("Request timed out");
      await vi.advanceTimersByTimeAsync(50_000);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not dedupe clean requests across backends", async () => {
    const url = "https://inflight-clean.example/?utm_source=x";
    const pending: Array<() => void> = [];
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          pending.push(() => resolve(response(cleanBody(url))));
        })
    );

    const first = cleanUrl(url);
    const duplicate = cleanUrl(url);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    writeSettings({ backendUrl: "https://backend.example", statsSource: "global" });
    const second = cleanUrl(url);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    pending.forEach((resolve) => resolve());
    await Promise.all([first, duplicate, second]);
  });

  it("does not dedupe alternative requests across backends", async () => {
    const url = "https://inflight-alt.example/?utm_source=x";
    const pending: Array<() => void> = [];
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          pending.push(() => resolve(response(altBody(url))));
        })
    );

    const first = fetchAlternativeFrontend(url);
    const duplicate = fetchAlternativeFrontend(url);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    writeSettings({ backendUrl: "https://backend.example", statsSource: "global" });
    const second = fetchAlternativeFrontend(url);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    pending.forEach((resolve) => resolve());
    await Promise.all([first, duplicate, second]);
  });
});
