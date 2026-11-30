/// <reference types="bun" />
import { beforeEach, describe, expect, mock, test } from "bun:test";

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

const {
  appendHistory,
  appendHistoryBatch,
  clearHistory,
  deleteHistoryEntry,
  readHistory,
} = await import("../history");

describe("history", () => {
  beforeEach(async () => {
    storage.clear();
    await clearHistory();
  });

  test("appends single and batched entries newest-first without dropping items", async () => {
    const now = Date.now();
    await appendHistory({
      id: "1",
      originalUrl: "https://example.com/?utm_source=a",
      cleanedUrl: "https://example.com/",
      createdAt: now - 2000,
    });
    await appendHistoryBatch([
      {
        id: "3",
        originalUrl: "https://reddit.com/r/test?utm_medium=android",
        cleanedUrl: "https://reddit.com/r/test",
        createdAt: now,
      },
      {
        id: "2",
        originalUrl: "https://youtube.com/watch?v=1&si=abc",
        cleanedUrl: "https://youtube.com/watch?v=1",
        createdAt: now - 1000,
        alternativeFrontend: "https://yewtu.be/watch?v=1",
      },
    ]);

    const entries = await readHistory();
    expect(entries.map((entry) => entry.id)).toEqual(["3", "2", "1"]);
    expect(entries[1].alternativeFrontend).toBe("https://yewtu.be/watch?v=1");
  });

  test("filters expired entries older than 30 days and deletes individual items", async () => {
    const now = Date.now();
    const thirtyOneDaysAgo = now - 31 * 24 * 60 * 60 * 1000;

    await appendHistory({
      id: "old",
      originalUrl: "https://old.example/?a=1",
      cleanedUrl: "https://old.example/",
      createdAt: thirtyOneDaysAgo,
    });
    await appendHistory({
      id: "fresh",
      originalUrl: "https://fresh.example/?a=1",
      cleanedUrl: "https://fresh.example/",
      createdAt: now,
    });

    let entries = await readHistory();
    expect(entries.map((e) => e.id)).toEqual(["fresh"]);

    entries = await deleteHistoryEntry("fresh");
    expect(entries).toHaveLength(0);
  });
});
