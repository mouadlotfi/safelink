"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

import { useToast } from "@/components/toast";
import {
  ensurePersonalCountSeeded,
  getSettingsSnapshot,
  normalizeBackendUrl,
  parseSettingsSnapshot,
  readPersonalCleanedCount,
  subscribePersonalCount,
  subscribeSettings,
  writeSettings,
  type AppSettings,
  type StatsSource,
} from "@/lib/preferences";

const subscribeHydration = () => () => {};

export function SettingsView() {
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false
  );
  const settingsSnapshot = useSyncExternalStore(subscribeSettings, getSettingsSnapshot, () => null);

  if (!hydrated) {
    return <div className="card p-6 text-sm text-[var(--text-dim)]">Loading settings…</div>;
  }

  return (
    <SettingsForm
      key={settingsSnapshot ?? "default"}
      initial={parseSettingsSnapshot(settingsSnapshot)}
    />
  );
}

function SettingsForm({ initial }: { initial: AppSettings }) {
  const [backendUrl, setBackendUrl] = useState(initial.backendUrl);
  const [statsSource, setStatsSource] = useState<StatsSource>(initial.statsSource);
  const [error, setError] = useState<string | null>(null);
  const personalCount = useSyncExternalStore(
    subscribePersonalCount,
    readPersonalCleanedCount,
    () => 0
  );
  const { showToast } = useToast();

  useEffect(() => {
    if (initial.statsSource === "personal") {
      ensurePersonalCountSeeded();
    }
  }, [initial.statsSource]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const normalized = normalizeBackendUrl(backendUrl);
    if (!normalized.ok) {
      setError(normalized.error);
      return;
    }

    writeSettings({ backendUrl: normalized.value, statsSource });
    setError(null);
    showToast("Settings saved", "success");
  };

  const selectStatsSource = (source: StatsSource) => {
    if (source === "personal") {
      ensurePersonalCountSeeded();
    }
    setStatsSource(source);
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="card p-6 space-y-5">
      <div className="space-y-2">
        <label className="label" htmlFor="backend-url">
          Backend URL
        </label>
        <input
          id="backend-url"
          className="input w-full"
          type="url"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="https://backend.example.com"
          value={backendUrl}
          onChange={(event) => {
            setBackendUrl(event.target.value);
            setError(null);
          }}
        />
        <p className="text-[12px] text-[var(--text-dim)]">
          Leave blank to use this site’s built-in proxy. Enter an origin only (no <code>/api</code> path).
        </p>
      </div>

      <fieldset className="space-y-3">
        <legend className="label">Links cleaned</legend>

        <label className="flex cursor-pointer items-start gap-3 text-[13px] text-[var(--text)]">
          <input
            type="radio"
            name="stats-source"
            value="global"
            checked={statsSource === "global"}
            onChange={() => selectStatsSource("global")}
            className="mt-0.5 accent-[var(--accent)]"
          />
          <span>
            <span className="block">Global</span>
            <span className="block text-[12px] text-[var(--text-dim)]">
              Use the selected backend’s site-wide count.
            </span>
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 text-[13px] text-[var(--text)]">
          <input
            type="radio"
            name="stats-source"
            value="personal"
            checked={statsSource === "personal"}
            onChange={() => selectStatsSource("personal")}
            className="mt-0.5 accent-[var(--accent)]"
          />
          <span>
            <span className="block">Mine</span>
            <span className="block text-[12px] text-[var(--text-dim)]">
              Count links cleaned by this browser.
            </span>
          </span>
        </label>

        <p className="text-[12px] text-[var(--text-dim)]">
          Your current count: {personalCount}
        </p>
      </fieldset>

      {error ? (
        <p role="alert" className="text-[12px] text-[var(--error)]">
          {error}
        </p>
      ) : null}

      <button type="submit" className="btn btn-primary">
        Save changes
      </button>

      <div className="space-y-2 text-[12px] text-[var(--text-dim)]">
        <p>
          Applies to clean, alternative, and stats requests in this browser. Address-bar shortcuts
          and API docs still use this site’s configured proxy.
        </p>
        <p>HTTPS pages cannot call an HTTP backend because browsers block mixed content.</p>
      </div>
    </form>
  );
}
