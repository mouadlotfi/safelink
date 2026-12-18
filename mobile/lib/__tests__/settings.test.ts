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
  ensurePersonalCountSeeded,
  incrementPersonalCleanedCount,
  readPersonalCleanedCount,
  readSettings,
  resetSettings,
  saveSettings,
} = await import("../settings");
const { appendHistory, clearHistory } = await import("../history");

const historyEntry = (id: string) => ({
  id,
  originalUrl: "https://example.com/?utm_source=newsletter",
  cleanedUrl: "https://example.com/",
  createdAt: Date.now(),
});

describe("settings", () => {
  beforeEach(async () => {
    storage.clear();
    await clearHistory();
    await resetSettings();
  });

  test("defaults to global stats and round-trips statsSource", async () => {
    expect((await readSettings()).statsSource).toBe("global");

    const saved = await saveSettings({
      apiBaseUrl: "https://custom.safelink.test/",
      apiKey: "secret-key",
      statsSource: "personal",
    });

    expect(saved).toEqual({
      apiBaseUrl: "https://custom.safelink.test",
      apiKey: "secret-key",
      statsSource: "personal",
    });
    expect(await readSettings()).toEqual(saved);
  });

  test("seeds once from history, increments, and survives clearing history", async () => {
    await appendHistory(historyEntry("one"));
    await appendHistory(historyEntry("two"));

    expect(await ensurePersonalCountSeeded()).toBe(2);
    await incrementPersonalCleanedCount(3);
    expect(await readPersonalCleanedCount()).toBe(5);

    await clearHistory();
    expect(await ensurePersonalCountSeeded()).toBe(5);

    await incrementPersonalCleanedCount(0);
    await incrementPersonalCleanedCount(-2);
    await incrementPersonalCleanedCount(Number.NaN);
    expect(await readPersonalCleanedCount()).toBe(5);
  });

  test("serializes concurrent increments without losing updates", async () => {
    await Promise.all([
      incrementPersonalCleanedCount(1),
      incrementPersonalCleanedCount(2),
    ]);
    expect(await readPersonalCleanedCount()).toBe(3);
  });
});
