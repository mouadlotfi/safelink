"use client";

import { readHistory } from "@/lib/history";

export type StatsSource = "global" | "personal";
export type AppSettings = { backendUrl: string; statsSource: StatsSource };

export const SETTINGS_STORAGE_KEY = "safelink-settings";
export const PERSONAL_COUNT_STORAGE_KEY = "safelink-personal-cleaned";

const DEFAULT_SETTINGS: AppSettings = { backendUrl: "", statsSource: "global" };

const settingsListeners = new Set<() => void>();
const personalCountListeners = new Set<() => void>();

const getWindow = (): Window | undefined => (typeof window === "undefined" ? undefined : window);

const defaultSettings = (): AppSettings => ({ ...DEFAULT_SETTINGS });

const notify = (listeners: Set<() => void>): void => {
  listeners.forEach((listener) => listener());
};

const subscribeToStorageKey = (
  key: string,
  listeners: Set<() => void>,
  listener: () => void
): (() => void) => {
  listeners.add(listener);

  const win = getWindow();
  const handleStorage = (event: StorageEvent): void => {
    if (event.key === null || event.key === key) {
      listener();
    }
  };
  win?.addEventListener("storage", handleStorage);

  return () => {
    listeners.delete(listener);
    win?.removeEventListener("storage", handleStorage);
  };
};

export function normalizeBackendUrl(
  input: string
): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: true, value: "" };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "Use a full http:// or https:// URL." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, error: "Use a full http:// or https:// URL." };
  }

  if (parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) {
    return {
      ok: false,
      error: "Use the backend origin only, for example https://backend.example.com.",
    };
  }

  return { ok: true, value: parsed.origin };
}

export function parseSettingsSnapshot(raw: string | null): AppSettings {
  if (!raw) {
    return defaultSettings();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return defaultSettings();
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return defaultSettings();
  }

  const value = parsed as Record<string, unknown>;
  if (value.statsSource !== "global" && value.statsSource !== "personal") {
    return defaultSettings();
  }
  if (typeof value.backendUrl !== "string") {
    return defaultSettings();
  }

  const normalized = normalizeBackendUrl(value.backendUrl);
  return {
    backendUrl: normalized.ok ? normalized.value : "",
    statsSource: value.statsSource,
  };
}

export function getSettingsSnapshot(): string | null {
  return getWindow()?.localStorage.getItem(SETTINGS_STORAGE_KEY) ?? null;
}

export function readSettings(): AppSettings {
  return parseSettingsSnapshot(getSettingsSnapshot());
}

export function subscribeSettings(listener: () => void): () => void {
  return subscribeToStorageKey(SETTINGS_STORAGE_KEY, settingsListeners, listener);
}

export function writeSettings(next: AppSettings): void {
  const win = getWindow();
  if (!win) {
    return;
  }

  if (next.statsSource === "personal") {
    ensurePersonalCountSeeded();
  }

  try {
    win.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ backendUrl: next.backendUrl, statsSource: next.statsSource })
    );
  } catch {
    return;
  }

  notify(settingsListeners);
}

export function getBackendBaseUrl(): string {
  return readSettings().backendUrl;
}

export function readPersonalCleanedCount(): number {
  const raw = getWindow()?.localStorage.getItem(PERSONAL_COUNT_STORAGE_KEY);
  if (raw === null || raw === undefined) {
    return 0;
  }

  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 ? value : 0;
}

export function subscribePersonalCount(listener: () => void): () => void {
  return subscribeToStorageKey(PERSONAL_COUNT_STORAGE_KEY, personalCountListeners, listener);
}

export function ensurePersonalCountSeeded(): void {
  const win = getWindow();
  if (!win) {
    return;
  }

  try {
    if (win.localStorage.getItem(PERSONAL_COUNT_STORAGE_KEY) !== null) {
      return;
    }
    win.localStorage.setItem(PERSONAL_COUNT_STORAGE_KEY, String(readHistory().length));
  } catch {
    return;
  }

  notify(personalCountListeners);
}

export function incrementPersonalCleanedCount(amount: number): void {
  if (!Number.isFinite(amount) || amount <= 0) {
    return;
  }

  const win = getWindow();
  if (!win) {
    return;
  }

  ensurePersonalCountSeeded();
  const next = readPersonalCleanedCount() + amount;

  try {
    win.localStorage.setItem(PERSONAL_COUNT_STORAGE_KEY, String(next));
  } catch {
    return;
  }

  notify(personalCountListeners);
}
