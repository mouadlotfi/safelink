"use client";

import { useSyncExternalStore, useState } from "react";
import { copyText } from "@/lib/clipboard";
import { useToast } from "./toast";

const engines = [
  { name: "Clean URL", path: "/go/clean?url=%s" },
  { name: "Privacy-friendly alternative", path: "/go/alt?url=%s" }
] as const;

const getRuntimeOrigin = (): string =>
  typeof window === "undefined" ? "" : window.location.origin;

const subscribeOrigin = (): (() => void) => () => {};

const getServerOrigin = (): string => "";

export function SearchEngineSetup() {
  const origin = useSyncExternalStore(subscribeOrigin, getRuntimeOrigin, getServerOrigin);
  const [copied, setCopied] = useState<string | null>(null);
  const { showToast } = useToast();

  const copyTemplate = async (name: string, path: string) => {
    try {
      await copyText(`${getRuntimeOrigin()}${path}`);
      setCopied(name);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
      showToast("Failed to copy to clipboard", "error");
    }
  };

  return (
    <section className="card p-6">
      <h2 className="section-title">Use Safelink from your browser address bar</h2>
      <p className="mt-3 text-[13px] text-[var(--text-dim)]">
        Safelink publishes OpenSearch definitions for browsers that discover search engines from websites.
        If your browser does not offer automatic discovery, add either URL below as a site-search shortcut.
      </p>

      <div className="mt-4 space-y-3">
        {engines.map((engine) => (
          <div key={engine.name} className="border border-[var(--border)] bg-[rgba(255,255,255,0.02)] p-4">
            <h3 className="text-[11px] uppercase tracking-[1px] text-[var(--text)]">{engine.name}</h3>
            <code className="code-block mt-2 block [overflow-wrap:anywhere] text-[11px]">
              {origin}
              {engine.path}
            </code>
            <button
              type="button"
              onClick={() => void copyTemplate(engine.name, engine.path)}
              className="btn btn-secondary btn-sm mt-3"
            >
              <span className="swap">
                <span
                  className={`swap-item ${copied === engine.name ? "swap-item-out" : ""}`}
                  aria-hidden={copied === engine.name}
                >
                  Copy URL
                </span>
                <span
                  className={`swap-item ${copied === engine.name ? "" : "swap-item-out"}`}
                  aria-hidden={copied !== engine.name}
                >
                  Copied
                </span>
              </span>
            </button>
          </div>
        ))}
      </div>

      <ol className="mt-5 list-decimal space-y-2 pl-5 text-[13px] text-[var(--text-dim)]">
        <li>
          In Chrome or another Chromium browser, open <strong>Settings → Search engine → Manage search engines and site search</strong>, then add a site search. In Edge, open <strong>Settings → Privacy, search, and services → Address bar and search</strong>.
        </li>
        <li>Paste one URL above, choose a shortcut such as <code>clean</code> or <code>alt</code>, and save.</li>
        <li>Type the shortcut, press Space or Tab, enter an HTTP(S) URL, then press Enter.</li>
      </ol>
      <p className="mt-4 border-t border-dashed border-[var(--border)] pt-4 text-[11px] text-[var(--text-dim)]">
        Copy URL uses this site’s address, including for self-hosted deployments. In Firefox, use the search-engine discovery option in the address bar when available, or add the URL as a custom search engine. The alternative shortcut opens the cleaned URL if no alternative frontend is found.
      </p>
    </section>
  );
}
