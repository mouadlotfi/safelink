"use client";

// Persists cleaned URL history in localStorage with size safeguards.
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

const getWindow = (): Window | undefined => (typeof window === "undefined" ? undefined : window);

// Strips `user:pass@` userinfo from http(s) URLs so credentials are never
// displayed or persisted. Non-http(s) and unparsable values pass through.
const sanitizeHistoryUrl = (value: string): string => {
  const trimmed = typeof value === "string" ? value.trim() : value;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return trimmed;
    }
    if (!parsed.username && !parsed.password) {
      return trimmed;
    }
    parsed.username = "";
    parsed.password = "";
    return parsed.toString();
  } catch {
    return trimmed;
  }
};

const isStoredHistoryEntry = (entry: unknown): entry is HistoryEntry => {
  if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
    return false;
  }

  const candidate = entry as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.originalUrl === "string" &&
    typeof candidate.cleanedUrl === "string" &&
    (candidate.alternativeFrontend == null ||
      typeof candidate.alternativeFrontend === "string")
  );
};

const parseEntries = (raw: string | null): HistoryEntry[] => {
  if (!raw) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const now = Date.now();
    return parsed
      // A single corrupt element (e.g. null) must not discard the rest of
      // the stored history or make migration overwrite it with an empty list.
      .filter(isStoredHistoryEntry)
      .map((entry) => {
        const createdAt = Number(entry.createdAt);
        return {
          ...entry,
          originalUrl: sanitizeHistoryUrl(entry.originalUrl),
          cleanedUrl: sanitizeHistoryUrl(entry.cleanedUrl),
          alternativeFrontend:
            typeof entry.alternativeFrontend === "string"
              ? sanitizeHistoryUrl(entry.alternativeFrontend)
              : entry.alternativeFrontend,
          // Clock skew can put a valid timestamp in the future; clamp it so
          // history never shows a date that has not happened yet.
          createdAt: Number.isFinite(createdAt) ? Math.min(createdAt, now) : createdAt
        };
      })
      .filter((entry) => Number.isFinite(entry.createdAt) && now - entry.createdAt < HISTORY_EXPIRY_MS)
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
};

const historyListeners = new Set<() => void>();

const notifyHistoryChange = (): void => {
  historyListeners.forEach((listener) => listener());
};

// Rewrites legacy entries once, so credentials already present in
// localStorage are removed rather than only masked at render time.
export function migrateHistoryStorage(): void {
  const win = getWindow();
  if (!win) {
    return;
  }

  try {
    const raw = win.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return;
    }
    const serialized = JSON.stringify(parseEntries(raw));
    if (serialized !== raw) {
      win.localStorage.setItem(STORAGE_KEY, serialized);
      notifyHistoryChange();
    }
  } catch {
    return;
  }
}

export function readHistory(): HistoryEntry[] {
  const win = getWindow();
  if (!win) {
    return [];
  }
  return parseEntries(win.localStorage.getItem(STORAGE_KEY));
}

// Raw stored value, suitable as a useSyncExternalStore snapshot. Reading it
// during render would disagree with the server-rendered empty state.
export function getHistorySnapshot(): string | null {
  return getWindow()?.localStorage.getItem(STORAGE_KEY) ?? null;
}

export function parseHistorySnapshot(raw: string | null): HistoryEntry[] {
  return parseEntries(raw);
}

export function subscribeHistory(listener: () => void): () => void {
  historyListeners.add(listener);

  const win = getWindow();
  const handleStorage = (event: StorageEvent): void => {
    if (event.key === null || event.key === STORAGE_KEY) {
      listener();
    }
  };
  win?.addEventListener("storage", handleStorage);

  return () => {
    historyListeners.delete(listener);
    win?.removeEventListener("storage", handleStorage);
  };
}

const persistHistory = (entries: HistoryEntry[]): void => {
  const win = getWindow();
  if (!win) {
    return;
  }

  try {
    win.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    notifyHistoryChange();
  } catch (error) {
    if (error instanceof Error && error.name === "QuotaExceededError") {
      const reduced = entries.slice(0, Math.floor(entries.length / 2));
      try {
        win.localStorage.setItem(STORAGE_KEY, JSON.stringify(reduced));
        notifyHistoryChange();
      } catch {
        try {
          win.localStorage.removeItem(STORAGE_KEY);
          notifyHistoryChange();
        } catch {
          return;
        }
      }
      return;
    }

  }
};

export function appendHistory(entry: HistoryEntry): void {
  const sanitizedEntry: HistoryEntry = {
    ...entry,
    originalUrl: sanitizeHistoryUrl(entry.originalUrl),
    cleanedUrl: sanitizeHistoryUrl(entry.cleanedUrl),
    alternativeFrontend:
      typeof entry.alternativeFrontend === "string"
        ? sanitizeHistoryUrl(entry.alternativeFrontend)
        : entry.alternativeFrontend
  };

  const list = readHistory();
  list.unshift(sanitizedEntry);

  let trimmed = list.slice(0, MAX_HISTORY_ENTRIES);
  let serialized = JSON.stringify(trimmed);

  while (serialized.length > HISTORY_STORAGE_LIMIT_BYTES && trimmed.length > 1) {
    const nextLength = Math.max(1, Math.floor(trimmed.length * 0.9));
    trimmed = trimmed.slice(0, nextLength);
    serialized = JSON.stringify(trimmed);
  }

  persistHistory(trimmed);
}

export function clearHistory(): void {
  const win = getWindow();
  if (!win) {
    return;
  }
  try {
    win.localStorage.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
  notifyHistoryChange();
}
