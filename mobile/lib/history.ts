import AsyncStorage from "@react-native-async-storage/async-storage";
import { APP_EVENTS, emitEvent } from "./events";

export type HistoryEntry = {
  id: string;
  originalUrl: string;
  cleanedUrl: string;
  createdAt: number;
  alternativeFrontend?: string | null;
};

const STORAGE_KEY = "safelink-history";
const MAX_HISTORY_ENTRIES = 400;
const HISTORY_STORAGE_LIMIT_BYTES = 4 * 1024 * 1024;
// Privacy: Auto-expire entries older than 30 days
const HISTORY_EXPIRY_MS = 30 * 24 * 60 * 60 * 1000;

const parseEntries = (raw: string | null): HistoryEntry[] => {
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as HistoryEntry[];
    if (!Array.isArray(parsed)) return [];

    const now = Date.now();
    return parsed
      .map((entry) => ({
        ...entry,
        createdAt: Number(entry.createdAt),
      }))
      .filter(
        (entry) =>
          typeof entry.id === "string" &&
          typeof entry.originalUrl === "string" &&
          typeof entry.cleanedUrl === "string" &&
          Number.isFinite(entry.createdAt) &&
          now - entry.createdAt < HISTORY_EXPIRY_MS
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
};

const persistHistory = async (entries: HistoryEntry[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Fallback: halve list if storage quota is tight
    const reduced = entries.slice(0, Math.floor(entries.length / 2));
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(reduced));
    } catch {
      try {
        await AsyncStorage.removeItem(STORAGE_KEY);
      } catch {
        // Nothing else we can do
      }
    }
  }
};

/** Read and prune non-expired history entries ordered newest first. */
export async function readHistory(): Promise<HistoryEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return parseEntries(raw);
  } catch {
    return [];
  }
}

/** Prepend one or more cleaned URL entries to local history in a single atomic write. */
export async function appendHistoryBatch(newEntries: HistoryEntry[]): Promise<void> {
  if (newEntries.length === 0) return;

  const list = await readHistory();
  const combined = [...newEntries, ...list];

  let trimmed = combined.slice(0, MAX_HISTORY_ENTRIES);
  let serialized = JSON.stringify(trimmed);

  while (serialized.length > HISTORY_STORAGE_LIMIT_BYTES && trimmed.length > 1) {
    const nextLength = Math.max(1, Math.floor(trimmed.length * 0.9));
    trimmed = trimmed.slice(0, nextLength);
    serialized = JSON.stringify(trimmed);
  }

  await persistHistory(trimmed);
  emitEvent(APP_EVENTS.HISTORY_UPDATED);
}

/** Prepend a single cleaned URL entry to local history. */
export async function appendHistory(entry: HistoryEntry): Promise<void> {
  await appendHistoryBatch([entry]);
}

/** Delete a single entry from local history by its ID. */
export async function deleteHistoryEntry(id: string): Promise<HistoryEntry[]> {
  const list = await readHistory();
  const filtered = list.filter((entry) => entry.id !== id);
  await persistHistory(filtered);
  emitEvent(APP_EVENTS.HISTORY_UPDATED);
  return filtered;
}

/** Clear all locally stored history entries. */
export async function clearHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
  emitEvent(APP_EVENTS.HISTORY_UPDATED);
}
