import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Linking from "expo-linking";
import { useShareIntentContext } from "expo-share-intent";
import {
  cleanUrl as cleanUrlViaApi,
  fetchAlternativeFrontend,
} from "@/lib/api-client";
import { APP_EVENTS, emitEvent } from "@/lib/events";
import { appendHistoryBatch } from "@/lib/history";
import { incrementPersonalCleanedCount } from "@/lib/settings";
import {
  copyToClipboard,
  openSafeUrl,
  readFromClipboard,
  shareText,
  triggerHaptic,
} from "@/lib/native";
import { colors, monoFontFamily } from "@/lib/theme";
import {
  extractUrls,
  formatInvalidUrlMessage,
  getInvalidUrls,
  parseInputUrls,
  replaceUrlsInText,
} from "@/lib/url-extract";
import {
  IconArrowUpRight,
  IconCheck,
  IconClipboardPaste,
  IconCopy,
  IconShare,
  IconSparkles,
  IconX,
} from "./Icons";
import { useToast } from "./Toast";

const COPY_FEEDBACK_DURATION_MS = 2000;

type InputMode = "urls" | "text";

type AlternativeFrontendMatch = {
  service: string;
  frontendUrl: string;
  isCustomOverride: boolean;
};

type CleanLineResult = {
  original: string;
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

const createEntryId = (): string =>
  `entry-${Date.now()}-${Math.random().toString(16).slice(2)}`;

type ResultActionsProps = {
  value: string;
  copiedValue: string | null;
  copyLabel: string;
  openUrl?: string;
  shareTitle?: string;
  onCopy: (value: string, label: string) => Promise<void>;
  onOpen: (url: string) => Promise<void>;
  onShare: (value: string, title?: string) => Promise<void>;
};

function ResultActions({
  value,
  copiedValue,
  copyLabel,
  openUrl,
  shareTitle,
  onCopy,
  onOpen,
  onShare,
}: ResultActionsProps) {
  const isCopied = copiedValue === value;

  return (
    <View style={styles.actionRow}>
      <Pressable
        onPress={() => void onCopy(value, copyLabel)}
        style={({ pressed }) => [
          styles.btnSmallSecondary,
          pressed && styles.btnSecondaryPressed,
        ]}
      >
        {isCopied ? (
          <>
            <IconCheck size={14} color={colors.status.success} />
            <Text style={styles.btnSmallText}>Copied</Text>
          </>
        ) : (
          <>
            <IconCopy size={14} color={colors.text.primary} />
            <Text style={styles.btnSmallText}>Copy</Text>
          </>
        )}
      </Pressable>

      {openUrl ? (
        <Pressable
          onPress={() => void onOpen(openUrl)}
          style={({ pressed }) => [
            styles.btnSmallSecondary,
            pressed && styles.btnSecondaryPressed,
          ]}
        >
          <Text style={styles.btnSmallText}>Open</Text>
          <IconArrowUpRight size={14} color={colors.text.primary} />
        </Pressable>
      ) : null}

      <Pressable
        onPress={() => void onShare(value, shareTitle)}
        style={({ pressed }) => [
          styles.btnSmallSecondary,
          pressed && styles.btnSecondaryPressed,
        ]}
      >
        <IconShare size={13} color={colors.text.primary} />
        <Text style={styles.btnSmallText}>Share</Text>
      </Pressable>
    </View>
  );
}

/**
 * Core URL cleaning interface mirroring the web UrlProcessor with mobile
 * clipboard, Share Sheet, and deep link support.
 */
export function UrlProcessor() {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<InputMode>("urls");
  const [output, setOutput] = useState("");
  const [results, setResults] = useState<CleanLineResult[]>([]);
  const [failures, setFailures] = useState<FailedLineResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);
  const [altFrontend, setAltFrontend] = useState<AlternativeFrontendMatch | null>(null);
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const [lastCleanCount, setLastCleanCount] = useState(0);

  const { showToast } = useToast();
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  const deepLinkUrl = Linking.useURL();
  const lastHandledDeepLinkRef = useRef<string | null>(null);

  const resetResults = useCallback(() => {
    setOutput("");
    setResults([]);
    setFailures([]);
    setAltFrontend(null);
    setLastCleanCount(0);
  }, []);

  useEffect(() => {
    if (!copiedValue) return;
    const id = setTimeout(() => setCopiedValue(null), COPY_FEEDBACK_DURATION_MS);
    return () => clearTimeout(id);
  }, [copiedValue]);

  const handleCopy = useCallback(
    async (value: string, label = "URL") => {
      if (!value) return;
      try {
        const ok = await copyToClipboard(value);
        if (!ok) {
          showToast("Failed to copy to clipboard", "error");
          return;
        }
        await triggerHaptic("success");
        setCopiedValue(value);
        showToast(`${label} copied to clipboard`, "success");
      } catch {
        showToast("Failed to copy to clipboard", "error");
      }
    },
    [showToast]
  );

  const handleOpen = useCallback(
    async (url: string) => {
      try {
        const opened = await openSafeUrl(url);
        if (!opened) {
          showToast("This URL uses an unsafe protocol and cannot be opened", "error");
        }
      } catch {
        showToast("Unable to open URL in browser", "error");
      }
    },
    [showToast]
  );

  const handleShare = useCallback(
    async (value: string, title = "Cleaned by Safelink") => {
      try {
        const outcome = await shareText(value, title);
        if (outcome === "copied") {
          showToast("Copied to clipboard for sharing", "success");
        }
      } catch {
        showToast("Unable to open share sheet", "error");
      }
    },
    [showToast]
  );

  const cleanUrlsBatch = useCallback(
    async (
      urls: string[]
    ): Promise<{ results: CleanLineResult[]; failures: FailedLineResult[] }> => {
      const outcomes = await Promise.all(
        urls.map(async (url) => {
          try {
            const data = await cleanUrlViaApi(url);
            return {
              ok: true as const,
              value: {
                original: url,
                cleaned: data.cleaned,
                wasExpanded: Boolean(data.wasExpanded),
                altFrontend: null,
              },
            };
          } catch (error) {
            return {
              ok: false as const,
              value: {
                original: url,
                error: error instanceof Error ? error.message : "Failed to clean URL",
              },
            };
          }
        })
      );

      const okResults: CleanLineResult[] = [];
      const errResults: FailedLineResult[] = [];
      for (const outcome of outcomes) {
        if (outcome.ok) {
          okResults.push(outcome.value);
        } else {
          errResults.push(outcome.value);
        }
      }
      return { results: okResults, failures: errResults };
    },
    []
  );

  const clean = useCallback(
    async (raw: string, overrideMode?: InputMode): Promise<void> => {
      const activeMode = overrideMode ?? mode;
      const urls = activeMode === "text" ? extractUrls(raw) : parseInputUrls(raw);

      if (urls.length === 0) {
        showToast(
          activeMode === "text" ? "No URLs found in text" : "Please enter a URL",
          "error"
        );
        resetResults();
        return;
      }

      const invalidUrls = getInvalidUrls(urls);
      if (invalidUrls.length > 0) {
        showToast(formatInvalidUrlMessage(invalidUrls, urls.length), "error");
        resetResults();
        return;
      }

      Keyboard.dismiss();
      setLoading(true);
      setAltFrontend(null);

      try {
        const { results: cleanedResults, failures: failedResults } =
          await cleanUrlsBatch(urls);

        let match: AlternativeFrontendMatch | null = null;
        if (urls.length === 1 && cleanedResults.length === 1) {
          try {
            const alt = await fetchAlternativeFrontend(urls[0]);
            if (alt.alternative) {
              match = {
                service: alt.service ?? "unknown",
                frontendUrl: alt.alternative,
                isCustomOverride: alt.isCustomFrontend,
              };
              cleanedResults[0].altFrontend = match.frontendUrl;
              cleanedResults[0].service = match.service;
              cleanedResults[0].isCustomFrontend = match.isCustomOverride;
            }
          } catch {
            // Alternative lookup is non-critical; cleaning should still succeed.
          }
        }

        if (activeMode === "text") {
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
        setAltFrontend(match);

        if (cleanedResults.length > 0) {
          await incrementPersonalCleanedCount(cleanedResults.length);
          setInput("");
          await triggerHaptic("success");
        }

        await appendHistoryBatch(
          cleanedResults.map((result) => ({
            id: createEntryId(),
            originalUrl: result.original,
            cleanedUrl: result.cleaned,
            createdAt: Date.now(),
            alternativeFrontend:
              urls.length === 1 && match ? match.frontendUrl : null,
          }))
        ).catch(() => undefined);

        if (failedResults.length > 0) {
          const detail = failedResults
            .map((failure) => `${failure.original}: ${failure.error}`)
            .join("; ");
          showToast(
            `${failedResults.length} URL${failedResults.length > 1 ? "s" : ""} failed — ${detail}`,
            "error"
          );
        }

        emitEvent(APP_EVENTS.STATS_UPDATED);
      } catch (error) {
        showToast(
          error instanceof Error ? error.message : "Failed to clean URL",
          "error"
        );
      } finally {
        setLoading(false);
      }
    },
    [cleanUrlsBatch, mode, resetResults, showToast]
  );

  useEffect(() => {
    if (!hasShareIntent) return;
    const candidate = shareIntent.webUrl ?? shareIntent.text ?? "";
    resetShareIntent();

    if (!candidate.trim()) return;
    setMode("urls");
    setInput(candidate);
    resetResults();
    void clean(candidate, "urls");
  }, [hasShareIntent, shareIntent, resetShareIntent, resetResults, clean]);

  useEffect(() => {
    if (!deepLinkUrl || deepLinkUrl === lastHandledDeepLinkRef.current) return;
    const parsed = Linking.parse(deepLinkUrl);
    const paramUrl =
      typeof parsed.queryParams?.url === "string"
        ? parsed.queryParams.url
        : null;

    if (paramUrl && paramUrl.trim()) {
      lastHandledDeepLinkRef.current = deepLinkUrl;
      setMode("urls");
      setInput(paramUrl);
      resetResults();
      void clean(paramUrl, "urls");
    }
  }, [deepLinkUrl, resetResults, clean]);

  const handlePasteClean = useCallback(async () => {
    try {
      const pasted = await readFromClipboard();
      if (!pasted.trim()) {
        showToast("Clipboard is empty", "info");
        return;
      }
      setInput(pasted);
      resetResults();
      await clean(pasted);
    } catch {
      showToast(
        "Failed to read from clipboard. Paste manually into the field above.",
        "info"
      );
    }
  }, [clean, resetResults, showToast]);

  const handleModeChange = useCallback(
    (nextMode: InputMode) => {
      setMode(nextMode);
      resetResults();
    },
    [resetResults]
  );

  const handleInputChange = useCallback(
    (text: string) => {
      setInput(text);
      resetResults();
    },
    [resetResults]
  );

  const hasResults = results.length > 0 || failures.length > 0;
  const joinedCleaned = results.map((result) => result.cleaned).join("\n");
  const copyTarget = mode === "text" ? output : joinedCleaned;

  return (
    <View style={styles.stack}>
      {/* Input Card */}
      <View style={styles.card}>
        <View
          pointerEvents="none"
          style={[
            styles.corner,
            styles.cornerTopLeft,
            focused && styles.cornerActive,
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.corner,
            styles.cornerBottomRight,
            focused && styles.cornerActive,
          ]}
        />
        <View style={styles.cardHeaderRow}>
          <Text style={styles.label}>
            {mode === "text" ? "Paste text" : "Enter URLs"}
          </Text>

          <View style={styles.segmented}>
            <Pressable
              onPress={() => handleModeChange("urls")}
              style={[styles.segmentBtn, mode === "urls" && styles.segmentBtnActive]}
            >
              <Text
                style={[
                  styles.segmentText,
                  mode === "urls" && styles.segmentTextActive,
                ]}
              >
                URLs
              </Text>
            </Pressable>
            <Pressable
              onPress={() => handleModeChange("text")}
              style={[
                styles.segmentBtn,
                styles.segmentBtnDivider,
                mode === "text" && styles.segmentBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  mode === "text" && styles.segmentTextActive,
                ]}
              >
                Text
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.inputWrap}>
          <TextInput
            value={input}
            onChangeText={handleInputChange}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder={
              mode === "text"
                ? "Paste any text containing links…"
                : "https://example.com/?utm_source=newsletter\nhttps://other.example/?ref=x"
            }
            placeholderTextColor="rgba(241, 245, 249, 0.43)"
            style={[styles.textInput, focused && styles.textInputFocused]}
          />
          {input.length > 0 && (
            <Pressable
              onPress={() => handleInputChange("")}
              style={styles.clearInputBtn}
              hitSlop={8}
              accessibilityLabel="Clear input"
            >
              <IconX size={16} color={colors.text.dim} />
            </Pressable>
          )}
        </View>

        <View style={styles.primaryActions}>
          <Pressable
            onPress={() => void handlePasteClean()}
            disabled={loading}
            style={({ pressed }) => [
              styles.btnPrimary,
              pressed && styles.btnPrimaryPressed,
              loading && styles.btnDisabled,
            ]}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <IconClipboardPaste size={16} color="#ffffff" />
            )}
            <Text style={styles.btnPrimaryText}>Paste & Clean</Text>
          </Pressable>

          {input.trim().length > 0 && (
            <Pressable
              onPress={() => void clean(input)}
              disabled={loading}
              style={({ pressed }) => [
                styles.btnSecondary,
                pressed && styles.btnSecondaryPressed,
                loading && styles.btnDisabled,
              ]}
            >
              <IconSparkles size={15} color={colors.text.primary} />
              <Text style={styles.btnSecondaryText}>Clean</Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Cleaned Results Card */}
      {hasResults && (
        <View style={styles.card}>
          <View style={styles.resultHeaderRow}>
            <Text style={styles.sectionTitle}>
              {mode === "text"
                ? "Cleaned text"
                : lastCleanCount > 1
                ? `Cleaned URLs (${lastCleanCount})`
                : "Cleaned URL"}
            </Text>

            {copyTarget ? (
              <ResultActions
                value={copyTarget}
                copiedValue={copiedValue}
                copyLabel={mode === "text" ? "Text" : "URLs"}
                openUrl={
                  mode === "urls" && lastCleanCount === 1 && results[0]
                    ? results[0].cleaned
                    : undefined
                }
                onCopy={handleCopy}
                onOpen={handleOpen}
                onShare={handleShare}
              />
            ) : null}
          </View>

          {copyTarget ? (
            <View style={styles.codeBlock}>
              <Text selectable style={styles.codeText}>
                {copyTarget}
              </Text>
            </View>
          ) : null}

          {failures.length > 0 && (
            <View style={styles.failureList}>
              {failures.map((failure, index) => (
                <View key={`${failure.original}-${index}`} style={styles.failureItem}>
                  <Text selectable style={styles.failureUrl}>
                    {failure.original}
                  </Text>
                  <Text style={styles.failureError}>{failure.error}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {/* Alternative Frontend Card */}
      {altFrontend && (
        <View style={styles.card}>
          <View style={styles.resultHeaderRow}>
            <View style={styles.resultTitleGroup}>
              <Text style={styles.sectionTitle}>Alternative Frontend</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{altFrontend.service}</Text>
              </View>
              {altFrontend.isCustomOverride && (
                <View style={[styles.badge, styles.badgeMuted]}>
                  <Text style={[styles.badgeText, styles.badgeMutedText]}>
                    Custom
                  </Text>
                </View>
              )}
            </View>

            <ResultActions
              value={altFrontend.frontendUrl}
              copiedValue={copiedValue}
              copyLabel="Alternative URL"
              openUrl={altFrontend.frontendUrl}
              shareTitle={`Alternative (${altFrontend.service})`}
              onCopy={handleCopy}
              onOpen={handleOpen}
              onShare={handleShare}
            />
          </View>

          <View style={styles.codeBlock}>
            <Text selectable style={styles.codeText}>
              {altFrontend.frontendUrl}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 24,
  },
  card: {
    backgroundColor: colors.bg.secondary,
    borderWidth: 1,
    borderColor: colors.border.default,
    padding: 20,
    gap: 14,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  corner: {
    position: "absolute",
    width: 12,
    height: 12,
    borderColor: colors.border.active,
    opacity: 0.5,
  },
  cornerTopLeft: {
    top: -1,
    left: -1,
    borderTopWidth: 1,
    borderLeftWidth: 1,
  },
  cornerBottomRight: {
    bottom: -1,
    right: -1,
    borderBottomWidth: 1,
    borderRightWidth: 1,
  },
  cornerActive: {
    opacity: 1,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  label: {
    fontFamily: monoFontFamily,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.text.muted,
  },
  sectionTitle: {
    fontFamily: monoFontFamily,
    fontSize: 13,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.text.primary,
  },
  segmented: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 255, 255, 0.02)",
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  segmentBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  segmentBtnDivider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.border.default,
  },
  segmentBtnActive: {
    backgroundColor: colors.accent.tintStrong,
  },
  segmentText: {
    fontFamily: monoFontFamily,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.text.muted,
  },
  segmentTextActive: {
    color: colors.accent.light,
  },
  inputWrap: {
    position: "relative",
  },
  textInput: {
    minHeight: 120,
    maxHeight: 240,
    backgroundColor: colors.bg.input,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: 0,
    paddingHorizontal: 16,
    paddingVertical: 14,
    paddingRight: 36,
    color: colors.text.primary,
    fontFamily: monoFontFamily,
    fontSize: 13,
    lineHeight: 20,
  },
  textInputFocused: {
    borderColor: colors.border.active,
  },
  clearInputBtn: {
    position: "absolute",
    top: 14,
    right: 14,
  },
  primaryActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  btnPrimary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.accent.hover,
    borderWidth: 1,
    borderColor: colors.accent.hover,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  btnPrimaryPressed: {
    backgroundColor: colors.accent.pressed,
    borderColor: colors.accent.pressed,
    transform: [{ scale: 0.98 }],
  },
  btnPrimaryText: {
    color: colors.text.white,
    fontFamily: monoFontFamily,
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  btnSecondary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "rgba(255, 255, 255, 0.02)",
    borderWidth: 1,
    borderColor: colors.border.default,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  btnSecondaryPressed: {
    backgroundColor: colors.bg.subtle,
    borderColor: colors.border.accentHover,
    transform: [{ scale: 0.98 }],
  },
  btnSecondaryText: {
    color: colors.text.label,
    fontFamily: monoFontFamily,
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  btnDisabled: {
    opacity: 0.45,
  },
  resultHeaderRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  resultTitleGroup: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.accent.tint,
    borderWidth: 1,
    borderColor: colors.border.accentBadge,
  },
  badgeMuted: {
    backgroundColor: "rgba(255, 255, 255, 0.02)",
    borderColor: colors.border.default,
  },
  badgeText: {
    fontFamily: monoFontFamily,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.accent.soft,
  },
  badgeMutedText: {
    color: colors.text.muted,
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  btnSmallSecondary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: "rgba(255, 255, 255, 0.02)",
  },
  btnSmallText: {
    fontFamily: monoFontFamily,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.text.label,
  },
  codeBlock: {
    backgroundColor: colors.bg.code,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderLeftWidth: 2,
    borderLeftColor: colors.accent.primary,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  codeText: {
    fontFamily: monoFontFamily,
    fontSize: 13,
    lineHeight: 22,
    color: colors.text.label,
  },
  failureList: {
    gap: 8,
  },
  failureItem: {
    borderWidth: 1,
    borderColor: colors.border.danger,
    backgroundColor: colors.status.errorBg,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 4,
  },
  failureUrl: {
    fontFamily: monoFontFamily,
    fontSize: 12,
    color: colors.status.error,
  },
  failureError: {
    fontFamily: monoFontFamily,
    fontSize: 11,
    color: colors.status.errorMuted,
  },
});
