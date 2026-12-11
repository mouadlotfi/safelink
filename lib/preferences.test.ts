import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearHistory } from "./history";
import {
  PERSONAL_COUNT_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
  ensurePersonalCountSeeded,
  incrementPersonalCleanedCount,
  normalizeBackendUrl,
  parseSettingsSnapshot,
  readPersonalCleanedCount,
  readSettings,
  subscribePersonalCount,
  writeSettings,
} from "./preferences";

const historyEntry = (id: string) => ({
  id,
  originalUrl: "https://example.com/?utm_source=newsletter",
  cleanedUrl: "https://example.com/",
  createdAt: Date.now(),
});

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("normalizeBackendUrl", () => {
  it("accepts a blank backend and an origin", () => {
    expect(normalizeBackendUrl("   ")).toEqual({ ok: true, value: "" });
    expect(normalizeBackendUrl("https://backend.example.com/")).toEqual({
      ok: true,
      value: "https://backend.example.com",
    });
    expect(normalizeBackendUrl("http://backend.example.com:8080/")).toEqual({
      ok: true,
      value: "http://backend.example.com:8080",
    });
  });

  it("rejects non-http protocols and malformed URLs", () => {
    for (const input of ["ftp://backend.example.com", "backend.example.com", "http://"]) {
      expect(normalizeBackendUrl(input)).toEqual({
        ok: false,
        error: "Use a full http:// or https:// URL.",
      });
    }
  });

  it("rejects credentials, paths, queries and fragments", () => {
    for (const input of [
      "https://user:pass@backend.example.com",
      "https://backend.example.com/api",
      "https://backend.example.com/?key=value",
      "https://backend.example.com/#fragment",
    ]) {
      expect(normalizeBackendUrl(input)).toEqual({
        ok: false,
        error: "Use the backend origin only, for example https://backend.example.com.",
      });
    }
  });
});

describe("settings storage", () => {
  it("defaults for absent, corrupt, or invalid settings", () => {
    expect(parseSettingsSnapshot(null)).toEqual({ backendUrl: "", statsSource: "global" });

    localStorage.setItem(SETTINGS_STORAGE_KEY, "{not json");
    expect(readSettings()).toEqual({ backendUrl: "", statsSource: "global" });

    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ backendUrl: "https://backend.example.com", statsSource: "other" })
    );
    expect(readSettings()).toEqual({ backendUrl: "", statsSource: "global" });

    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ backendUrl: 42, statsSource: "global" })
    );
    expect(readSettings()).toEqual({ backendUrl: "", statsSource: "global" });

    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ backendUrl: "https://backend.example.com/api", statsSource: "personal" })
    );
    expect(readSettings()).toEqual({ backendUrl: "", statsSource: "personal" });
  });

  it("round-trips normalized settings", () => {
    writeSettings({ backendUrl: "https://backend.example.com", statsSource: "global" });

    expect(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) as string)).toEqual({
      backendUrl: "https://backend.example.com",
      statsSource: "global",
    });
    expect(readSettings()).toEqual({
      backendUrl: "https://backend.example.com",
      statsSource: "global",
    });
  });
});

describe("personal cleaned count", () => {
  it("seeds once from history, increments, and survives clearing history", () => {
    localStorage.setItem(
      "safelink-history",
      JSON.stringify([historyEntry("one"), historyEntry("two")])
    );

    writeSettings({ backendUrl: "", statsSource: "personal" });
    expect(readPersonalCleanedCount()).toBe(2);

    incrementPersonalCleanedCount(3);
    expect(readPersonalCleanedCount()).toBe(5);

    clearHistory();
    expect(readPersonalCleanedCount()).toBe(5);

    ensurePersonalCountSeeded();
    expect(readPersonalCleanedCount()).toBe(5);
  });

  it("ignores non-positive and non-finite increments", () => {
    localStorage.setItem(PERSONAL_COUNT_STORAGE_KEY, "4");

    incrementPersonalCleanedCount(0);
    incrementPersonalCleanedCount(-2);
    incrementPersonalCleanedCount(Number.NaN);

    expect(readPersonalCleanedCount()).toBe(4);
  });

  it("returns zero for corrupt values", () => {
    localStorage.setItem(PERSONAL_COUNT_STORAGE_KEY, "not-a-number");
    expect(readPersonalCleanedCount()).toBe(0);
  });

  it("notifies subscribers on increment", () => {
    localStorage.setItem(PERSONAL_COUNT_STORAGE_KEY, "1");
    const listener = vi.fn();
    const unsubscribe = subscribePersonalCount(listener);

    incrementPersonalCleanedCount(2);

    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    incrementPersonalCleanedCount(1);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
