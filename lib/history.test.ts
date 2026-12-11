import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  appendHistory,
  clearHistory,
  migrateHistoryStorage,
  readHistory,
  type HistoryEntry,
} from "./history";

const DAY_MS = 24 * 60 * 60 * 1000;

const makeEntry = (overrides: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id: "id-1",
  originalUrl: "https://example.com/?utm_source=newsletter",
  cleanedUrl: "https://example.com/",
  createdAt: Date.now(),
  ...overrides,
});

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("readHistory", () => {
  it("returns an empty list when nothing is stored", () => {
    expect(readHistory()).toEqual([]);
  });

  it("ignores corrupt JSON", () => {
    localStorage.setItem("safelink-history", "{not json");
    expect(readHistory()).toEqual([]);
  });

  it("ignores a stored non-array value", () => {
    localStorage.setItem("safelink-history", JSON.stringify({ url: "nope" }));
    expect(readHistory()).toEqual([]);
  });

  it("keeps valid entries when the stored list contains corrupt elements", () => {
    localStorage.setItem(
      "safelink-history",
      JSON.stringify([null, makeEntry({ id: "valid" })])
    );

    expect(readHistory().map((entry) => entry.id)).toEqual(["valid"]);

    migrateHistoryStorage();

    const stored = localStorage.getItem("safelink-history");
    expect(stored).not.toBeNull();
    expect(stored).not.toBe("[]");
    expect(JSON.parse(stored as string).map((entry: HistoryEntry) => entry.id)).toEqual(["valid"]);
  });

  it("drops entries whose stored fields are not strings", () => {
    localStorage.setItem(
      "safelink-history",
      JSON.stringify([
        { ...makeEntry({ id: "bad-original" }), originalUrl: { nested: true } },
        { ...makeEntry({ id: "bad-cleaned" }), cleanedUrl: ["https://example.com/"] },
        makeEntry({ id: "valid" })
      ])
    );

    expect(readHistory().map((entry) => entry.id)).toEqual(["valid"]);
  });

  it("filters out entries older than the 30-day expiry", () => {
    localStorage.setItem(
      "safelink-history",
      JSON.stringify([
        makeEntry({ id: "old", createdAt: Date.now() - 31 * DAY_MS }),
        makeEntry({ id: "fresh", createdAt: Date.now() - 1 * DAY_MS }),
      ])
    );

    expect(readHistory().map((entry) => entry.id)).toEqual(["fresh"]);
  });

  it("clamps future timestamps so History never shows a date that has not happened", () => {
    const future = Date.now() + 2 * DAY_MS;
    localStorage.setItem("safelink-history", JSON.stringify([makeEntry({ id: "future", createdAt: future })]));

    const [entry] = readHistory();

    expect(entry.id).toBe("future");
    expect(entry.createdAt).toBeLessThanOrEqual(Date.now());
    expect(entry.createdAt).toBeGreaterThan(Date.now() - 10_000);
  });

  it("masks userinfo from stored original, cleaned and alternative URLs", () => {
    localStorage.setItem(
      "safelink-history",
      JSON.stringify([
        makeEntry({
          originalUrl: "https://user:pass@example.com/path?q=1#frag",
          cleanedUrl: "https://user:pass@example.com/",
          alternativeFrontend: "https://user:pass@frontend.example/",
        }),
      ])
    );

    const [entry] = readHistory();

    expect(entry.originalUrl).toBe("https://example.com/path?q=1#frag");
    expect(entry.cleanedUrl).toBe("https://example.com/");
    expect(entry.alternativeFrontend).toBe("https://frontend.example/");
    expect(JSON.stringify(readHistory())).not.toContain("user:pass@");
  });
});

describe("appendHistory", () => {
  it("prepends new entries and reads them back newest-first", () => {
    appendHistory(makeEntry({ id: "first" }));
    appendHistory(makeEntry({ id: "second" }));

    expect(readHistory().map((entry) => entry.id)).toEqual(["second", "first"]);
  });

  it("caps the list at 400 entries", () => {
    for (let i = 0; i < 410; i++) {
      appendHistory(makeEntry({ id: `entry-${i}` }));
    }

    expect(readHistory()).toHaveLength(400);
  });

  it("persists no credentials while preserving port, query and fragment", () => {
    appendHistory(
      makeEntry({
        originalUrl: "https://user:pass@example.com:8443/path?q=1#frag",
        cleanedUrl: "https://user:pass@example.com:8443/",
        alternativeFrontend: "https://user:pass@alt.example/",
      })
    );

    expect(localStorage.getItem("safelink-history")).not.toContain("user:pass");

    const [entry] = readHistory();
    expect(entry.originalUrl).toBe("https://example.com:8443/path?q=1#frag");
    expect(entry.cleanedUrl).toBe("https://example.com:8443/");
    expect(entry.alternativeFrontend).toBe("https://alt.example/");
  });

  it("reduces the list when localStorage quota is exceeded", () => {
    // Inject a controllable storage instead of spying the ambient one: which
    // implementation the test runtime exposes (Node's webstorage accessor,
    // Bun's global, jsdom's) varies by environment.
    const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    const stored: string[] = [];
    const fakeStorage = {
      get length() {
        return 0;
      },
      clear: vi.fn(),
      getItem: vi.fn((key: string) =>
        key === "safelink-history"
          ? (stored.length > 0 ? stored[stored.length - 1] : null)
          : null
      ),
      key: vi.fn(() => null),
      removeItem: vi.fn(),
      setItem: vi.fn((_key: string, value: string) => {
        stored.push(value);
      })
    };
    Object.defineProperty(globalThis, "localStorage", {
      value: fakeStorage,
      writable: true,
      configurable: true
    });

    try {
      for (let i = 0; i < 100; i++) {
        appendHistory(makeEntry({ id: `entry-${i}` }));
      }

      // 101st write exceeds the quota → persistHistory halves the list.
      fakeStorage.setItem.mockImplementationOnce(() => {
        const quotaError = new Error("quota");
        quotaError.name = "QuotaExceededError";
        throw quotaError;
      });
      appendHistory(makeEntry({ id: "overflow" }));

      expect(readHistory().length).toBeLessThan(100);
    } finally {
      if (original) {
        Object.defineProperty(globalThis, "localStorage", original);
      } else {
        delete (globalThis as { localStorage?: unknown }).localStorage;
      }
    }
  });
});

describe("clearHistory", () => {
  it("clears all stored entries", () => {
    appendHistory(makeEntry());
    clearHistory();
    expect(readHistory()).toEqual([]);
  });
});
