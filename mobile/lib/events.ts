type Listener = () => void;

const listeners = new Map<string, Set<Listener>>();

export const APP_EVENTS = {
  STATS_UPDATED: "safelink:stats-updated",
  HISTORY_UPDATED: "safelink:history-updated",
} as const;

/** Subscribe to an internal app event. Returns an unsubscribe callback. */
export function subscribeEvent(event: string, listener: Listener): () => void {
  let set = listeners.get(event);
  if (!set) {
    set = new Set();
    listeners.set(event, set);
  }
  set.add(listener);

  return () => {
    set?.delete(listener);
    if (set?.size === 0) {
      listeners.delete(event);
    }
  };
}

/** Notify all active listeners for an internal app event. */
export function emitEvent(event: string): void {
  const set = listeners.get(event);
  if (!set) return;
  for (const listener of set) {
    try {
      listener();
    } catch {
      // Keep notifying remaining listeners even if one throws.
    }
  }
}
