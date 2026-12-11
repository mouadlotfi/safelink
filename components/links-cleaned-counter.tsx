"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { fetchStats } from "@/lib/api-client";
import {
  ensurePersonalCountSeeded,
  getSettingsSnapshot,
  parseSettingsSnapshot,
  readPersonalCleanedCount,
  subscribePersonalCount,
  subscribeSettings,
} from "@/lib/preferences";

export const STATS_UPDATED_EVENT = "safelink:stats-updated";

const numberFormatter = new Intl.NumberFormat("en-US");

export function LinksCleanedCounter() {
  const settingsSnapshot = useSyncExternalStore(
    subscribeSettings,
    getSettingsSnapshot,
    () => undefined
  );
  const settings = settingsSnapshot === undefined ? null : parseSettingsSnapshot(settingsSnapshot);
  const statsSource = settings?.statsSource;
  const backendUrl = settings?.backendUrl;
  const personalCount = useSyncExternalStore(
    subscribePersonalCount,
    readPersonalCleanedCount,
    () => 0
  );
  const [linksCleaned, setLinksCleaned] = useState<number | null>(null);
  const isPersonal = statsSource === "personal";

  useEffect(() => {
    if (statsSource !== "global") {
      return;
    }

    let active = true;

    const refreshStats = async () => {
      try {
        const stats = await fetchStats();
        if (active) {
          setLinksCleaned(stats.linksCleaned);
        }
      } catch {
        if (active) {
          setLinksCleaned((current) => current ?? 0);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void refreshStats();
      }
    };

    void refreshStats();
    window.addEventListener(STATS_UPDATED_EVENT, refreshStats);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      window.removeEventListener(STATS_UPDATED_EVENT, refreshStats);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [backendUrl, statsSource]);

  useEffect(() => {
    if (statsSource === "personal") {
      ensurePersonalCountSeeded();
    }
  }, [statsSource]);

  return (
    <aside
      aria-label={isPersonal ? "Links cleaned by you" : "Links cleaned site-wide"}
      className="card relative isolate w-full p-4 sm:w-[220px] animate-slide-up"
    >
      <span className="label">{isPersonal ? "Your links cleaned" : "Links cleaned"}</span>
      <p
        aria-live="polite"
        className="mt-2 text-2xl leading-none tracking-tight text-[var(--text)]"
      >
        {isPersonal
          ? numberFormatter.format(personalCount)
          : linksCleaned === null
            ? "..."
            : numberFormatter.format(linksCleaned)}
      </p>
      <div className="absolute right-3 top-3 h-1.5 w-1.5 bg-[var(--accent)] shadow-[0_0_12px_var(--accent-glow)]" />
    </aside>
  );
}
