import AsyncStorage from "@react-native-async-storage/async-storage";
import { APP_EVENTS, emitEvent } from "./events";
import { readHistory } from "./history";
import { isSafeHttpUrl } from "./url-extract";

export const DEFAULT_API_BASE_URL = "https://safelink.mouadlotfi.com";
const SETTINGS_STORAGE_KEY = "safelink-mobile-settings";
const PERSONAL_COUNT_STORAGE_KEY = "safelink-personal-cleaned";

export type StatsSource = "global" | "personal";

export type AppSettings = {
  apiBaseUrl: string;
  apiKey: string;
  statsSource: StatsSource;
};

const DEFAULT_SETTINGS: AppSettings = {
  apiBaseUrl: DEFAULT_API_BASE_URL,
  apiKey: "",
  statsSource: "global",
};

let cachedSettings: AppSettings | null = null;

/** Normalize a base URL by trimming whitespace and trailing slashes. */
export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  return trimmed || DEFAULT_API_BASE_URL;
}

/** Read persisted app settings, falling back to production defaults. */
export async function readSettings(): Promise<AppSettings> {
  if (cachedSettings) {
    return cachedSettings;
  }

  try {
    const raw = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      cachedSettings = DEFAULT_SETTINGS;
      return DEFAULT_SETTINGS;
    }

    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const candidateUrl = typeof parsed.apiBaseUrl === "string"
      ? normalizeBaseUrl(parsed.apiBaseUrl)
      : DEFAULT_API_BASE_URL;

    const settings: AppSettings = {
      apiBaseUrl: isSafeHttpUrl(candidateUrl) ? candidateUrl : DEFAULT_API_BASE_URL,
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey.trim() : "",
      statsSource: parsed.statsSource === "personal" ? "personal" : "global",
    };
    cachedSettings = settings;
    return settings;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Persist updated app settings and refresh the in-memory cache. */
export async function saveSettings(next: Partial<AppSettings>): Promise<AppSettings> {
  const current = await readSettings();
  const candidateUrl = next.apiBaseUrl !== undefined
    ? normalizeBaseUrl(next.apiBaseUrl)
    : current.apiBaseUrl;

  if (!isSafeHttpUrl(candidateUrl)) {
    throw new Error("Server URL must start with http:// or https://");
  }

  const merged: AppSettings = {
    apiBaseUrl: candidateUrl,
    apiKey: next.apiKey !== undefined ? next.apiKey.trim() : current.apiKey,
    statsSource:
      next.statsSource === "personal" || next.statsSource === "global"
        ? next.statsSource
        : current.statsSource,
  };

  cachedSettings = merged;
  await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
  return merged;
}

/** Reset app settings to the default production Safelink server. */
export async function resetSettings(): Promise<AppSettings> {
  cachedSettings = DEFAULT_SETTINGS;
  try {
    await AsyncStorage.removeItem(SETTINGS_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
  return DEFAULT_SETTINGS;
}

const parsePersonalCount = (raw: string | null): number => {
  if (raw === null) return 0;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 ? value : 0;
};

let personalCountQueue: Promise<void> = Promise.resolve();

const enqueuePersonalCount = <T>(task: () => Promise<T>): Promise<T> => {
  const run = personalCountQueue.then(task);
  personalCountQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
};

const readPersonalCountUnqueued = async (): Promise<number> => {
  try {
    return parsePersonalCount(await AsyncStorage.getItem(PERSONAL_COUNT_STORAGE_KEY));
  } catch {
    return 0;
  }
};

const ensurePersonalCountSeededUnqueued = async (): Promise<number> => {
  try {
    const existing = await AsyncStorage.getItem(PERSONAL_COUNT_STORAGE_KEY);
    if (existing !== null) {
      return parsePersonalCount(existing);
    }

    const history = await readHistory();
    await AsyncStorage.setItem(PERSONAL_COUNT_STORAGE_KEY, String(history.length));
    emitEvent(APP_EVENTS.STATS_UPDATED);
    return history.length;
  } catch {
    return 0;
  }
};

/** Read the locally tracked count of links cleaned by this device. */
export async function readPersonalCleanedCount(): Promise<number> {
  return enqueuePersonalCount(readPersonalCountUnqueued);
}

/** Seed the personal count from existing history once, then return it. */
export async function ensurePersonalCountSeeded(): Promise<number> {
  return enqueuePersonalCount(ensurePersonalCountSeededUnqueued);
}

/** Increment the personal cleaned count, seeding from history on first use. */
export async function incrementPersonalCleanedCount(amount: number): Promise<void> {
  if (!Number.isFinite(amount) || amount <= 0) return;

  return enqueuePersonalCount(async () => {
    try {
      const current = await ensurePersonalCountSeededUnqueued();
      await AsyncStorage.setItem(PERSONAL_COUNT_STORAGE_KEY, String(current + amount));
      emitEvent(APP_EVENTS.STATS_UPDATED);
    } catch {
      // Personal counter is best-effort; history remains the source of truth.
    }
  });
}
