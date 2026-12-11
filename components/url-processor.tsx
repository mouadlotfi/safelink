"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { appendHistory } from "@/lib/history";
import { cleanUrl as cleanUrlViaApi, fetchAlternativeFrontend } from "@/lib/api-client";
import { copyText } from "@/lib/clipboard";
import { extractUrls, replaceUrlsInText } from "@/lib/url-extract";
import { incrementPersonalCleanedCount } from "@/lib/preferences";
import { STATS_UPDATED_EVENT } from "./links-cleaned-counter";
import { IconArrowUpRight, IconClipboardPaste, IconCopy, IconCheck, IconLoader } from "./icons";
import { useToast } from "./toast";

const COPY_FEEDBACK_DURATION_MS = 2000;

type InputMode = "urls" | "text";

type AlternativeFrontendMatch = {
  service: string;
  frontendUrl: string;
  isCustomOverride: boolean;
};

type CleanLineResult = {
  original: string;
  expanded?: string;
  cleaned: string;
  wasExpanded: boolean;
  altFrontend: string | null;
  service?: string;
  isCustomFrontend?: boolean;
};

type FailedLineResult = {
  original: string;
  error: string;
};

const parseInputUrls = (raw: string): string[] =>
  raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap((line) => {
      const urls = extractUrls(line);
      return urls.length > 0 ? urls : [line];
    });

const getInvalidUrls = (urls: string[]): string[] =>
  urls.filter((url) => {
    try {
      new URL(url);
      return false;
    } catch {
      return true;
    }
  });

const createEntryId = (): string => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `entry-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const formatInvalidUrlMessage = (invalidUrls: string[], total: number): string => {
  if (invalidUrls.length === total) {
    return "Please enter a valid URL";
  }
  const suffix = invalidUrls.length > 1 ? "s" : "";
  return `Invalid URL${suffix}: ${invalidUrls.join(", ")}`;
};

const TOAST_URL_MAX_CHARS = 80;

const truncateUrlForToast = (value: string): string => {
  const chars = Array.from(value);
  if (chars.length <= TOAST_URL_MAX_CHARS) {
    return value;
  }
  return `${chars.slice(0, TOAST_URL_MAX_CHARS - 1).join("")}…`;
};

type DiffSegment = {
  text: string;
  removed: boolean;
};

type AshOverlayState = {
  runId: number;
  segments: DiffSegment[];
  hasRemoved: boolean;
  fadeDelayMs: number;
};

const MAX_ASH_SPANS = 120;

const pushSegment = (segments: DiffSegment[], text: string, removed: boolean): void => {
  if (!text) {
    return;
  }
  const last = segments[segments.length - 1];
  if (last && last.removed === removed) {
    last.text += text;
  } else {
    segments.push({ text, removed });
  }
};

const diffOriginalToCleaned = (original: string, cleaned: string): DiffSegment[] => {
  if (original === cleaned) {
    return [{ text: original, removed: false }];
  }

  let prefixLen = 0;
  const minLen = Math.min(original.length, cleaned.length);
  while (prefixLen < minLen && original[prefixLen] === cleaned[prefixLen]) {
    prefixLen++;
  }

  let suffixLen = 0;
  while (
    suffixLen < minLen - prefixLen &&
    original[original.length - 1 - suffixLen] === cleaned[cleaned.length - 1 - suffixLen]
  ) {
    suffixLen++;
  }

  const segments: DiffSegment[] = [];
  pushSegment(segments, original.slice(0, prefixLen), false);

  const origMid = original.slice(prefixLen, original.length - suffixLen);
  const cleanMid = cleaned.slice(prefixLen, cleaned.length - suffixLen);

  if (cleanMid.length === 0) {
    pushSegment(segments, origMid, true);
  } else {
    const origTokens = origMid.split(/(?=[?&#])|(?<=[?&#])/).filter(Boolean);
    const cleanTokens = cleanMid.split(/(?=[?&#])|(?<=[?&#])/).filter(Boolean);

    if (origTokens.length * cleanTokens.length <= 4096) {
      const m = origTokens.length;
      const n = cleanTokens.length;
      const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
      for (let i = m - 1; i >= 0; i--) {
        for (let j = n - 1; j >= 0; j--) {
          if (origTokens[i] === cleanTokens[j]) {
            dp[i][j] = Math.max(1 + dp[i + 1][j + 1], dp[i + 1][j], dp[i][j + 1]);
          } else {
            dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
          }
        }
      }

      let i = 0;
      let j = 0;
      while (i < m) {
        if (
          j < n &&
          origTokens[i] === cleanTokens[j] &&
          dp[i][j] === 1 + dp[i + 1][j + 1] &&
          dp[i + 1][j] < dp[i][j]
        ) {
          pushSegment(segments, origTokens[i], false);
          i++;
          j++;
        } else if (j < n && dp[i][j + 1] > dp[i + 1][j]) {
          j++;
        } else {
          pushSegment(segments, origTokens[i], true);
          i++;
        }
      }
    } else {
      pushSegment(segments, origMid, true);
    }
  }

  pushSegment(segments, original.slice(original.length - suffixLen), false);
  return segments;
};

const renderAshSegments = (segments: DiffSegment[]): ReactNode => {
  const totalRemovedChars = segments.reduce(
    (sum, segment) => sum + (segment.removed ? Array.from(segment.text).length : 0),
    0
  );
  const chunkSize = totalRemovedChars > MAX_ASH_SPANS ? Math.ceil(totalRemovedChars / MAX_ASH_SPANS) : 1;
  const totalUnits = Math.max(1, Math.ceil(totalRemovedChars / chunkSize));
  let removedUnitIdx = 0;

  return segments.map((segment, segIdx) => {
    if (!segment.removed) {
      const keptParts = segment.text.split(/(?<=[/:?&#=])/).filter(Boolean);
      return keptParts.map((part, partIdx) => (
        <span key={`kept-${segIdx}-${partIdx}`}>{part}</span>
      ));
    }

    const chars = Array.from(segment.text);
    const units: string[] = [];
    for (let i = 0; i < chars.length; i += chunkSize) {
      units.push(chars.slice(i, i + chunkSize).join(""));
    }

    return units.map((unit) => {
      const idx = removedUnitIdx++;
      const delayMs =
        totalUnits <= 1
          ? 0
          : totalUnits <= 25
            ? idx * 10
            : Math.round((idx / (totalUnits - 1)) * 240);
      const dx = ((idx % 4) - 1.5) * 2;
      const rot = idx % 2 === 0 ? -((idx % 3) * 3 + 4) : (idx % 3) * 3 + 4;
      const hasFleck = idx % 2 === 0;

      return (
        <span
          key={`ash-${segIdx}-${idx}`}
          className={hasFleck ? "ash-char ash-char-fleck" : "ash-char"}
          style={
            {
              "--ash-delay": `${delayMs}ms`,
              "--ash-dx": `${dx}px`,
              "--ash-rot": `${rot}deg`,
            } as CSSProperties
          }
        >
          {unit}
        </span>
      );
    });
  });
};

export function UrlProcessor() {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<InputMode>("urls");
  const [output, setOutput] = useState("");
  const [results, setResults] = useState<CleanLineResult[]>([]);
  const [failures, setFailures] = useState<FailedLineResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [altFrontend, setAltFrontend] = useState<AlternativeFrontendMatch | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [lastCleanCount, setLastCleanCount] = useState(0);
  const [ashOverlay, setAshOverlay] = useState<AshOverlayState | null>(null);

  const { showToast } = useToast();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const allowFocusAfterCopyRef = useRef(true);
  const ashRunIdRef = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    // On touch devices (pointer: coarse), skip auto-focusing the textarea after
    // copying to prevent the mobile virtual keyboard from popping open.
    const mediaQuery = window.matchMedia("(pointer: coarse)");
    const updateAllowFocus = (matches: boolean) => {
      allowFocusAfterCopyRef.current = !matches;
    };

    updateAllowFocus(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      updateAllowFocus(event.matches);
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  const resetResults = useCallback((): void => {
    setOutput("");
    setResults([]);
    setFailures([]);
    setAltFrontend(null);
    setLastCleanCount(0);
    setAshOverlay(null);
  }, []);

  useEffect(() => {
    if (allowFocusAfterCopyRef.current) {
      textareaRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!copiedUrl) {
      return;
    }
    const timeoutId = setTimeout(() => setCopiedUrl(null), COPY_FEEDBACK_DURATION_MS);
    return () => clearTimeout(timeoutId);
  }, [copiedUrl]);


  const handleCopy = useCallback(async (value: string, label = "URL"): Promise<void> => {
    if (!value) {
      return;
    }
    try {
      await copyText(value);
      showToast(`${label} copied to clipboard`, "success");
      setCopiedUrl(value);
    } catch {
      showToast("Failed to copy to clipboard", "error");
      return;
    }
    if (allowFocusAfterCopyRef.current) {
      textareaRef.current?.focus();
    }
  }, [showToast]);

  const pushHistory = useCallback(
    (originalUrl: string, cleanedUrl: string, alternativeUrl: string | null) => {
      try {
        appendHistory({
          id: createEntryId(),
          originalUrl,
          cleanedUrl,
          createdAt: Date.now(),
          alternativeFrontend: alternativeUrl
        });
      } catch {}
    },
    []
  );

  const cleanUrls = useCallback(
    async (urls: string[]): Promise<{ results: CleanLineResult[]; failures: FailedLineResult[] }> => {
      const outcomes = await Promise.all(
        urls.map(async (url) => {
          try {
            const data = await cleanUrlViaApi(url);
            return {
              ok: true as const,
              value: {
                original: url,
                expanded: data.expanded,
                cleaned: data.cleaned,
                wasExpanded: data.wasExpanded,
                altFrontend: null
              }
            };
          } catch (error) {
            return {
              ok: false as const,
              value: { original: url, error: error instanceof Error ? error.message : "Failed to clean URL" }
            };
          }
        })
      );

      const results: CleanLineResult[] = [];
      const failures: FailedLineResult[] = [];
      for (const outcome of outcomes) {
        if (outcome.ok) {
          results.push(outcome.value);
        } else {
          failures.push(outcome.value);
        }
      }
      return { results, failures };
    },
    []
  );

  const clean = useCallback(
    async (raw: string): Promise<void> => {
      const urls = mode === "text" ? extractUrls(raw) : parseInputUrls(raw);

      if (urls.length === 0) {
        showToast(mode === "text" ? "No URLs found in text" : "Please enter a URL", "error");
        resetResults();
        return;
      }

      const invalidUrls = getInvalidUrls(urls);
      if (invalidUrls.length > 0) {
        showToast(formatInvalidUrlMessage(invalidUrls, urls.length), "error");
        resetResults();
        return;
      }

      setAshOverlay(null);
      setLoading(true);
      setAltFrontend(null);
      try {
        const { results: cleanedResults, failures: failedResults } = await cleanUrls(urls);

        // Render results before the optional alternative lookup.
        if (mode === "text") {
          const replacements = new Map(
            cleanedResults.map((result) => [result.original, result.cleaned])
          );
          setOutput(replaceUrlsInText(raw, replacements));
        } else {
          setOutput("");
        }

        setResults(cleanedResults);
        setFailures(failedResults);
        setLastCleanCount(cleanedResults.length);
        if (cleanedResults.length > 0) {
          incrementPersonalCleanedCount(cleanedResults.length);
          if (mode === "urls" && cleanedResults.length === 1) {
            const result = cleanedResults[0];
            // Diff expanded short links from the expanded URL, not the typed link.
            const ashSource = result.wasExpanded ? result.expanded : result.original;
            if (!ashSource || (result.wasExpanded && ashSource === result.cleaned)) {
              setAshOverlay(null);
            } else {
              const segments = diffOriginalToCleaned(ashSource, result.cleaned);
              const removedCount = segments.reduce(
                (sum, segment) => sum + (segment.removed ? Array.from(segment.text).length : 0),
                0
              );
              const hasRemoved = removedCount > 0;
              if (result.wasExpanded && !hasRemoved) {
                setAshOverlay(null);
              } else {
                const maxCharDelay = Math.min(Math.max(removedCount - 1, 0) * 10, 240);
                const fadeDelayMs = Math.max(460, maxCharDelay + 340);
                ashRunIdRef.current += 1;
                setAshOverlay({
                  runId: ashRunIdRef.current,
                  segments,
                  hasRemoved,
                  fadeDelayMs,
                });
              }
            }
          } else {
            setAshOverlay(null);
          }
        }

        setInput("");

        if (failedResults.length > 0) {
          const detail = failedResults
            .map((failure) => `${truncateUrlForToast(failure.original)}: ${failure.error}`)
            .join("; ");
          showToast(`${failedResults.length} URL${failedResults.length > 1 ? "s" : ""} failed — ${detail}`, "error");
        }

        window.dispatchEvent(new Event(STATS_UPDATED_EVENT));

        // The optional alt lookup runs after the cleaned result is visible.
        let match: AlternativeFrontendMatch | null = null;
        if (urls.length === 1 && cleanedResults.length === 1) {
          try {
            const alt = await fetchAlternativeFrontend(urls[0]);
            if (alt.alternative) {
              match = {
                service: alt.service ?? "unknown",
                frontendUrl: alt.alternative,
                isCustomOverride: alt.isCustomFrontend
              };
              setResults((previous) =>
                previous.map((result, index) =>
                  index === 0
                    ? {
                        ...result,
                        altFrontend: match!.frontendUrl,
                        service: match!.service,
                        isCustomFrontend: match!.isCustomOverride,
                      }
                    : result
                )
              );
            }
          } catch {
            // Optional: keep the cleaned result if alt lookup fails.
          }
        }

        setAltFrontend(match);

        cleanedResults.forEach((result) => {
          const alternativeUrl = urls.length === 1 && match ? match.frontendUrl : null;
          pushHistory(result.original, result.cleaned, alternativeUrl);
        });
      } catch (error) {
        showToast(error instanceof Error ? error.message : "Failed to clean URL", "error");
      } finally {
        setLoading(false);
      }
    },
    [cleanUrls, mode, pushHistory, resetResults, showToast]
  );

  const handlePasteClean = useCallback(async (): Promise<void> => {
    if (!navigator.clipboard?.readText) {
      textareaRef.current?.focus();
      showToast("Clipboard not supported. Paste manually to clean automatically.", "info");
      return;
    }

    try {
      const pasted = await navigator.clipboard.readText();
      setInput(pasted);
      await clean(pasted);
    } catch {
      textareaRef.current?.focus();
      showToast("Failed to read from clipboard. Paste manually to clean automatically.", "info");
    }
  }, [clean, showToast]);


  const handleInputChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(event.target.value);
    resetResults();
  }, [resetResults]);

  const handleInputPaste = useCallback(
    (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const pasted = event.clipboardData.getData("text");
      if (!pasted) {
        return;
      }
      event.preventDefault();

      setInput(pasted);
      resetResults();
      void clean(pasted);
    },
    [resetResults, clean]
  );

  const handleModeChange = useCallback(
    (nextMode: InputMode) => {
      setMode(nextMode);
      resetResults();
    },
    [resetResults]
  );

  const hasResults = results.length > 0 || failures.length > 0;
  const joinedCleaned = results.map((result) => result.cleaned).join("\n");
  const copyTarget = mode === "text" ? output : joinedCleaned;
  const isCleanedCopied = copiedUrl === copyTarget && Boolean(copyTarget);
  const isAltCopied = Boolean(altFrontend) && copiedUrl === altFrontend?.frontendUrl;


  return (
    <div className="space-y-6">
      <div className="card card-bracket p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <label htmlFor="url-input" className="label">
            {mode === "text" ? "Paste text" : "Enter URLs"}
          </label>
          <div className="seg">
            <button
              type="button"
              onClick={() => handleModeChange("urls")}
              className={`seg-btn ${mode === "urls" ? "seg-btn-active" : ""}`}
            >
              URLs
            </button>
            <button
              type="button"
              onClick={() => handleModeChange("text")}
              className={`seg-btn ${mode === "text" ? "seg-btn-active" : ""}`}
            >
              Text
            </button>
          </div>
        </div>
        <div className="relative">
          <textarea
            id="url-input"
            placeholder={
              mode === "text"
                ? "Paste any text containing links…"
                : "https://example.com/?utm_source=newsletter\nhttps://other.example/?ref=x"
            }
            value={input}
            onChange={handleInputChange}
            onPaste={handleInputPaste}
            ref={textareaRef}
            inputMode={mode === "urls" ? "url" : "text"}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            className="input block w-full min-h-[120px] resize-y"
          />
          {ashOverlay && (
            <div
              key={`input-ash-${ashOverlay.runId}`}
              aria-hidden="true"
              data-text={ashOverlay.hasRemoved ? undefined : ashOverlay.segments[0]?.text}
              className={
                ashOverlay.hasRemoved
                  ? "input-ash-overlay"
                  : "input-ash-overlay input-ash-overlay-plain"
              }
              style={
                ashOverlay.hasRemoved
                  ? ({ "--ash-fade-delay": `${ashOverlay.fadeDelayMs}ms` } as CSSProperties)
                  : undefined
              }
            >
              {ashOverlay.hasRemoved ? renderAshSegments(ashOverlay.segments) : null}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={handlePasteClean} disabled={loading} className="btn btn-primary">
            {loading ? <IconLoader className="h-4 w-4 animate-spin" /> : <IconClipboardPaste className="h-4 w-4" />}
            Paste & Clean
          </button>
        </div>

      </div>

      {hasResults && (
        <div className="card p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="section-title">
              {mode === "text" ? "Cleaned text" : lastCleanCount > 1 ? `Cleaned URLs (${lastCleanCount})` : "Cleaned URL"}
            </span>
            {copyTarget && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(copyTarget, mode === "text" ? "Text" : "URLs")}
                  className="btn btn-secondary btn-sm"
                >
                  <span className="swap">
                    <span className={`swap-item ${isCleanedCopied ? "swap-item-out" : ""}`} aria-hidden={isCleanedCopied}>
                      <IconCopy className="h-3.5 w-3.5" />
                      Copy
                    </span>
                    <span className={`swap-item ${isCleanedCopied ? "" : "swap-item-out"}`} aria-hidden={!isCleanedCopied}>
                      <IconCheck className="h-3.5 w-3.5" />
                      Copied
                    </span>
                  </span>
                </button>
                {mode === "urls" && lastCleanCount === 1 && results[0] && (
                  <a href={results[0].cleaned} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                    Open
                    <IconArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>

          {copyTarget && <div className="code-block">{copyTarget}</div>}

          {failures.length > 0 && (
            <ul className="mt-4 grid min-w-0 gap-2">
              {failures.map((failure) => (
                <li
                  key={failure.original}
                  className="border border-[rgba(248,113,113,0.2)] bg-[rgba(248,113,113,0.05)] px-4 py-3"
                >
                  <p className="break-all text-[12px] text-[var(--error)]">{failure.original}</p>
                  <p className="mt-1 text-[11px] text-[rgba(248,113,113,0.7)]">{failure.error}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {altFrontend && (
        <div className="card p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="section-title">Alternative Frontend</span>
              <span className="badge">{altFrontend.service}</span>
              {altFrontend.isCustomOverride && (
                <span className="chip chip-muted">Custom</span>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleCopy(altFrontend.frontendUrl, "Alternative URL")}
                className="btn btn-secondary btn-sm"
              >
                <span className="swap">
                  <span className={`swap-item ${isAltCopied ? "swap-item-out" : ""}`} aria-hidden={isAltCopied}>
                    <IconCopy className="h-3.5 w-3.5" />
                    Copy
                  </span>
                  <span className={`swap-item ${isAltCopied ? "" : "swap-item-out"}`} aria-hidden={!isAltCopied}>
                    <IconCheck className="h-3.5 w-3.5" />
                    Copied
                  </span>
                </span>
              </button>
              <a
                href={altFrontend.frontendUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-secondary btn-sm"
              >
                Open
                <IconArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
          <div className="code-block">
            {altFrontend.frontendUrl}
          </div>
        </div>
      )}
    </div>
  );
}
