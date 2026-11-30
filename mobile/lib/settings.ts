import AsyncStorage from "@react-native-async-storage/async-storage";
import { isSafeHttpUrl } from "./url-extract";

export const DEFAULT_API_BASE_URL = "https://safelink.mouadlotfi.com";
const SETTINGS_STORAGE_KEY = "safelink-mobile-settings";

export type AppSettings = {
  apiBaseUrl: string;
  apiKey: string;
};

const DEFAULT_SETTINGS: AppSettings = {
  apiBaseUrl: DEFAULT_API_BASE_URL,
  apiKey: "",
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
