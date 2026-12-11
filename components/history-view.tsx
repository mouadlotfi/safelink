"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import clsx from "clsx";
import {
  clearHistory,
  getHistorySnapshot,
  migrateHistoryStorage,
  parseHistorySnapshot,
  subscribeHistory,
} from "@/lib/history";
import { IconDownload, IconTrash } from "./icons";
import { useToast } from "./toast";

const HOLD_DURATION_MS = 2000;
const CLEAR_EXIT_MS = 150;
const HISTORY_PAGE_SIZE = 50;

function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

type HistoryUrlValueProps = {
  label: string;
  url: string | null | undefined;
  href?: string;
  onUnsafeClick?: () => void;
  muted?: boolean;
};

const LONG_URL_THRESHOLD = 160;

function HistoryUrlValue({ label, url, href, onUnsafeClick, muted = false }: HistoryUrlValueProps) {
  const [expanded, setExpanded] = useState(false);
  const value = url ?? "";
  const isLong = Array.from(value).length > LONG_URL_THRESHOLD;
  const clampClass = isLong && !expanded ? "history-url-clamped" : "";

  return (
    <div className="min-w-0">
      <p className="meta-key">{label}</p>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer noopener"
          className={clsx("link-accent meta-val mt-1 block break-all", clampClass)}
          onClick={(event) => {
            if (onUnsafeClick) {
              event.preventDefault();
              onUnsafeClick();
            }
          }}
        >
          {value}
        </a>
      ) : (
        <p className={clsx("meta-val mt-1 block break-all", muted && "text-[var(--text-dim)]", clampClass)}>
          {value}
        </p>
      )}
      {isLong ? (
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={expanded ? `Show less of ${label} URL` : `Show full ${label} URL`}
          className="mt-1 text-[10px] uppercase tracking-[1px] text-[var(--accent)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "Show less" : "Show full"}
        </button>
      ) : null}
    </div>
  );
}

export function HistoryView() {
  const { showToast } = useToast();
  // localStorage is not available during SSR. Subscribing through
  // useSyncExternalStore keeps the server-rendered empty state and the first
  // client render in agreement, then swaps in the stored entries.
  const rawHistory = useSyncExternalStore(subscribeHistory, getHistorySnapshot, () => null);
  const entries = useMemo(() => parseHistorySnapshot(rawHistory), [rawHistory]);

  const handleExport = useCallback((): void => {
    if (!entries.length) {
      return;
    }
    const payload = JSON.stringify(entries, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `safelink-history-${new Date().toISOString()}.json`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }, [entries]);

  const hasEntries = entries.length > 0;

  const holdTimer = useRef<number | null>(null);
  const clearTimer = useRef<number | null>(null);
  const [isHolding, setIsHolding] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [visibleCount, setVisibleCount] = useState(HISTORY_PAGE_SIZE);

  const handleClear = useCallback((): void => {
    if (clearTimer.current !== null) {
      return;
    }
    setIsClearing(true);
    clearTimer.current = window.setTimeout(() => {
      clearTimer.current = null;
      setIsClearing(false);
      clearHistory();
    }, CLEAR_EXIT_MS);
  }, []);

  const cancelHold = useCallback((): void => {
    if (holdTimer.current !== null) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    setIsHolding(false);
  }, []);

  const startHold = useCallback((): void => {
    if (!hasEntries || isClearing || holdTimer.current !== null) {
      return;
    }
    setIsHolding(true);
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null;
      setIsHolding(false);
      handleClear();
    }, HOLD_DURATION_MS);
  }, [handleClear, hasEntries, isClearing]);

  useEffect(
    () => () => {
      clearTimeout(holdTimer.current ?? undefined);
      clearTimeout(clearTimer.current ?? undefined);
    },
    [],
  );

  useEffect(() => {
    migrateHistoryStorage();
  }, []);

  const topDomains = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      try {
        const domain = new URL(entry.cleanedUrl).hostname.replace(/^www\./, "");
        if (domain) counts.set(domain, (counts.get(domain) ?? 0) + 1);
      } catch {}
    }
    return [...counts.entries()]
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [entries]);

  return (
    <>
      <div className="card p-6">
        <span className="label">Your cleaning activity</span>
        <div className="mt-3 flex flex-wrap gap-2">
          {topDomains.length > 0 ? (
            topDomains.map((stat) => (
              <span
                key={stat.domain}
                className="chip chip-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                title={stat.domain}
                aria-label={`${stat.domain}, ${stat.count} ${stat.count === 1 ? "link" : "links"}`}
                tabIndex={0}
              >
                <span className="min-w-0 truncate">{stat.domain}</span>
                <span className="shrink-0 text-[var(--text-dim)]">×{stat.count}</span>
              </span>
            ))
          ) : (
            <span className="text-[12px] text-[var(--text-dim)]">No activity recorded on this device yet.</span>
          )}
        </div>
      </div>

      <div className="card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-[var(--text-dim)]">
          URLs you have cleaned on this device are saved locally. Export or clear them at any time.
        </p>
        <div className="flex shrink-0 flex-nowrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={!hasEntries}
            aria-label="Export JSON"
            className={clsx(
              "btn btn-secondary btn-sm shrink-0 whitespace-nowrap",
              !hasEntries && "pointer-events-none opacity-40",
            )}
          >
            <IconDownload className="h-4 w-4" />
            Export <span className="max-[389px]:hidden">JSON</span>
          </button>
          <button
            type="button"
            disabled={!hasEntries}
            title="Hold 2 seconds to clear"
            aria-label="Clear History, hold 2 seconds"
            className={clsx(
              "btn btn-danger btn-hold btn-sm shrink-0 whitespace-nowrap",
              isHolding && "is-holding",
              !hasEntries && "pointer-events-none opacity-40",
            )}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              startHold();
            }}
            onPointerUp={cancelHold}
            onPointerLeave={cancelHold}
            onPointerCancel={cancelHold}
            onBlur={cancelHold}
            onKeyDown={(event) => {
              if (event.key !== " " && event.key !== "Enter") return;
              event.preventDefault();
              if (event.repeat) return;
              startHold();
            }}
            onKeyUp={(event) => {
              if (event.key !== " " && event.key !== "Enter") return;
              cancelHold();
            }}
          >
            <IconTrash className="h-4 w-4" />
            Clear <span className="max-[389px]:hidden">History</span>
          </button>
        </div>
      </div>

      <div className="card min-w-0 p-4 sm:p-6">
        {!hasEntries ? (
          <p className="text-[13px] text-[var(--text-dim)]">
            No entries yet. Clean a URL from the main screen to populate your local history.
          </p>
        ) : (
          <>
            <ul className={clsx("history-list grid min-w-0 gap-4", isClearing && "history-list-out")}>
              {entries.slice(0, visibleCount).map((entry) => {
                const cleanedIsSafe = isSafeUrl(entry.cleanedUrl);
                const altIsSafe = entry.alternativeFrontend ? isSafeUrl(entry.alternativeFrontend) : false;

                return (
                  <li
                    key={entry.id}
                    className="min-w-0 border border-[var(--border)] bg-[rgba(255,255,255,0.02)] p-5 transition-colors hover:border-[rgba(59,130,246,0.3)]"
                  >
                    <div className="flex flex-col gap-2 text-[11px] text-[var(--text-dim)] sm:flex-row sm:items-center sm:justify-between">
                      <span>{new Date(entry.createdAt).toLocaleString()}</span>
                      <span className="text-[10px] uppercase tracking-[1px]">Stored locally only</span>
                    </div>
                    <div className="mt-3 grid min-w-0 gap-3 border-t border-dashed border-[var(--border)] pt-3">
                      <HistoryUrlValue label="Original" url={entry.originalUrl} muted />
                      <HistoryUrlValue
                        label="Cleaned"
                        url={entry.cleanedUrl}
                        href={cleanedIsSafe ? entry.cleanedUrl : "#"}
                        onUnsafeClick={
                          cleanedIsSafe
                            ? undefined
                            : () => showToast("This URL uses an unsafe protocol and cannot be opened", "error")
                        }
                      />
                      {entry.alternativeFrontend ? (
                        <HistoryUrlValue
                          label="Alternative"
                          url={entry.alternativeFrontend}
                          href={altIsSafe ? entry.alternativeFrontend : "#"}
                          onUnsafeClick={
                            altIsSafe
                              ? undefined
                              : () => showToast("This URL uses an unsafe protocol and cannot be opened", "error")
                          }
                        />
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            {entries.length > visibleCount ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[12px] text-[var(--text-dim)]">
                  Showing {visibleCount} of {entries.length}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      setVisibleCount((count) => Math.min(count + HISTORY_PAGE_SIZE, entries.length))
                    }
                  >
                    Show 50 more
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setVisibleCount(entries.length)}
                  >
                    Show all
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </>
  );
}
