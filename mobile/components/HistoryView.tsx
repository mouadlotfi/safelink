import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { APP_EVENTS, subscribeEvent } from "@/lib/events";
import {
  clearHistory,
  deleteHistoryEntry,
  readHistory,
  type HistoryEntry,
} from "@/lib/history";
import {
  copyToClipboard,
  openSafeUrl,
  shareText,
  triggerHaptic,
} from "@/lib/native";
import { colors, layout, monoFontFamily } from "@/lib/theme";
import { IconCopy, IconDownload, IconShare, IconTrash } from "./Icons";
import { useToast } from "./Toast";

/** Mirrors the web HistoryView with activity summary, JSON export, and local entry cards. */
export function HistoryView() {
  const { showToast } = useToast();
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadHistory = useCallback(async () => {
    const items = await readHistory();
    setEntries(items);
  }, []);

  useEffect(() => {
    void loadHistory();
    return subscribeEvent(APP_EVENTS.HISTORY_UPDATED, () => {
      void loadHistory();
    });
  }, [loadHistory]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadHistory();
    setRefreshing(false);
  }, [loadHistory]);

  const topDomains = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      try {
        const domain = new URL(entry.cleanedUrl).hostname.replace(/^www\./, "");
        if (domain) counts.set(domain, (counts.get(domain) ?? 0) + 1);
      } catch {
        // Ignore malformed URLs in legacy entries
      }
    }
    return [...counts.entries()]
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [entries]);

  const handleExport = useCallback(async () => {
    if (!entries.length) return;
    const payload = JSON.stringify(entries, null, 2);

    if (Platform.OS === "web" && typeof document !== "undefined") {
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `safelink-history-${new Date().toISOString()}.json`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 500);
      showToast("History exported as JSON", "success");
      return;
    }

    try {
      const outcome = await shareText(payload, "Safelink History JSON");
      if (outcome === "copied") {
        showToast("History JSON copied to clipboard", "success");
      }
    } catch {
      showToast("Failed to export history", "error");
    }
  }, [entries, showToast]);

  const performClear = useCallback(async () => {
    await clearHistory();
    setEntries([]);
    await triggerHaptic("light");
    showToast("History cleared", "info");
  }, [showToast]);

  const handleClear = useCallback(() => {
    if (!entries.length) return;

    if (Platform.OS === "web") {
      void performClear();
      return;
    }

    Alert.alert(
      "Clear History",
      "Remove all locally saved cleaned URLs from this device?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear History",
          style: "destructive",
          onPress: () => void performClear(),
        },
      ]
    );
  }, [entries.length, performClear]);

  const handleDeleteOne = useCallback(
    async (id: string) => {
      const next = await deleteHistoryEntry(id);
      setEntries(next);
      await triggerHaptic("light");
      showToast("Entry removed", "info");
    },
    [showToast]
  );

  const handleOpen = useCallback(
    async (url: string) => {
      try {
        const ok = await openSafeUrl(url);
        if (!ok) {
          showToast(
            "This URL uses an unsafe protocol and cannot be opened",
            "error"
          );
        }
      } catch {
        showToast("Unable to open URL", "error");
      }
    },
    [showToast]
  );

  const handleCopy = useCallback(
    async (url: string) => {
      const ok = await copyToClipboard(url);
      if (ok) {
        await triggerHaptic("success");
        showToast("URL copied to clipboard", "success");
      } else {
        showToast("Failed to copy to clipboard", "error");
      }
    },
    [showToast]
  );

  const hasEntries = entries.length > 0;

  const listHeader = (
    <View style={styles.headerStack}>
      <View style={styles.pageHeader}>
        <View style={styles.eyebrowRow}>
          <View style={styles.eyebrowDot} />
          <Text style={styles.eyebrowText}>Safelink</Text>
        </View>
        <Text style={styles.pageTitle}>History</Text>
        <Text style={styles.pageSubtitle}>View previously cleaned URLs</Text>
      </View>

      {/* Activity card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Your cleaning activity</Text>
        {topDomains.length > 0 ? (
          <View style={styles.domainPills}>
            {topDomains.map((stat) => (
              <View key={stat.domain} style={styles.domainPill}>
                <Text style={styles.domainText}>{stat.domain}</Text>
                <Text style={styles.domainCount}>×{stat.count}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.emptyActivityText}>
            No activity recorded on this device yet.
          </Text>
        )}
      </View>

      {/* Export & Clear controls */}
      <View style={styles.card}>
        <Text style={styles.bodyText}>
          URLs you have cleaned on this device are saved locally. Export or
          clear them at any time.
        </Text>
        <View style={styles.toolbarRow}>
          <Pressable
            onPress={() => void handleExport()}
            disabled={!hasEntries}
            style={({ pressed }) => [
              styles.btnSecondary,
              pressed && styles.btnPressed,
              !hasEntries && styles.btnDisabled,
            ]}
          >
            <IconDownload size={16} color={colors.text.primary} />
            <Text style={styles.btnSecondaryText}>Export JSON</Text>
          </Pressable>

          <Pressable
            onPress={handleClear}
            disabled={!hasEntries}
            style={({ pressed }) => [
              styles.btnDanger,
              pressed && styles.btnDangerPressed,
              !hasEntries && styles.btnDisabled,
            ]}
          >
            <IconTrash size={16} color={colors.status.error} />
            <Text style={styles.btnDangerText}>Clear History</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

  return (
    <FlatList
      data={entries}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={listHeader}
      contentContainerStyle={styles.listContent}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void handleRefresh()}
          tintColor={colors.accent.primary}
          colors={[colors.accent.primary]}
        />
      }
      ListEmptyComponent={
        <View style={styles.card}>
          <Text style={styles.bodyText}>
            No entries yet. Clean a URL from the main screen to populate your
            local history.
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.entryCard}>
          <View style={styles.entryMetaRow}>
            <Text style={styles.timestamp}>
              {new Date(item.createdAt).toLocaleString()}
            </Text>
            <View style={styles.entryMetaRight}>
              <Text style={styles.localLabel}>Stored locally only</Text>
              <Pressable
                onPress={() => void handleCopy(item.cleanedUrl)}
                hitSlop={8}
                style={styles.iconBtn}
                accessibilityLabel="Copy cleaned URL"
              >
                <IconCopy size={14} color={colors.text.muted} />
              </Pressable>
              <Pressable
                onPress={() => void shareText(item.cleanedUrl, "Cleaned URL")}
                hitSlop={8}
                style={styles.iconBtn}
                accessibilityLabel="Share cleaned URL"
              >
                <IconShare size={14} color={colors.text.muted} />
              </Pressable>
              <Pressable
                onPress={() => void handleDeleteOne(item.id)}
                hitSlop={8}
                style={styles.iconBtn}
                accessibilityLabel="Delete entry"
              >
                <IconTrash size={14} color={colors.status.error} />
              </Pressable>
            </View>
          </View>

          <View style={styles.entryBody}>
            <View style={styles.urlBlock}>
              <Text style={styles.fieldLabel}>Original</Text>
              <Text selectable style={styles.originalUrl}>
                {item.originalUrl}
              </Text>
            </View>

            <View style={styles.urlBlock}>
              <Text style={styles.fieldLabel}>Cleaned</Text>
              <Pressable onPress={() => void handleOpen(item.cleanedUrl)}>
                <Text style={styles.linkUrl}>{item.cleanedUrl}</Text>
              </Pressable>
            </View>

            {item.alternativeFrontend ? (
              <View style={styles.urlBlock}>
                <Text style={styles.fieldLabel}>Alternative</Text>
                <Pressable
                  onPress={() => void handleOpen(item.alternativeFrontend!)}
                >
                  <Text style={styles.linkUrl}>{item.alternativeFrontend}</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    width: "100%",
    maxWidth: layout.maxContentWidth,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 32,
  },
  headerStack: {
    gap: 24,
    marginBottom: 16,
  },
  pageHeader: {
    marginBottom: 0,
  },
  eyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 12,
  },
  eyebrowDot: {
    width: 6,
    height: 6,
    backgroundColor: colors.accent.primary,
    shadowColor: colors.accent.primary,
    shadowOpacity: 0.6,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  eyebrowText: {
    fontFamily: monoFontFamily,
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.text.muted,
  },
  pageTitle: {
    fontFamily: monoFontFamily,
    fontSize: 30,
    textTransform: "uppercase",
    color: colors.text.primary,
    letterSpacing: -0.5,
    lineHeight: 38,
    marginBottom: 10,
  },
  pageSubtitle: {
    fontFamily: monoFontFamily,
    fontSize: 13,
    lineHeight: 21,
    color: colors.text.muted,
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
  cardTitle: {
    fontFamily: monoFontFamily,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.text.muted,
  },
  emptyActivityText: {
    fontFamily: monoFontFamily,
    fontSize: 12,
    lineHeight: 18,
    color: colors.text.muted,
  },
  domainPills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  domainPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: "rgba(255, 255, 255, 0.02)",
  },
  domainText: {
    fontFamily: monoFontFamily,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.text.muted,
  },
  domainCount: {
    fontFamily: monoFontFamily,
    fontSize: 10,
    color: colors.text.muted,
  },
  bodyText: {
    fontFamily: monoFontFamily,
    fontSize: 13,
    lineHeight: 21,
    color: colors.text.muted,
  },
  toolbarRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  btnSecondary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: "rgba(255, 255, 255, 0.02)",
  },
  btnPressed: {
    backgroundColor: colors.bg.subtle,
    borderColor: colors.border.accentHover,
    transform: [{ scale: 0.98 }],
  },
  btnSecondaryText: {
    fontFamily: monoFontFamily,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.text.label,
  },
  btnDanger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border.dangerButton,
    backgroundColor: colors.status.errorBtnBg,
  },
  btnDangerPressed: {
    backgroundColor: "rgba(248, 113, 113, 0.12)",
    borderColor: "rgba(248, 113, 113, 0.5)",
    transform: [{ scale: 0.98 }],
  },
  btnDangerText: {
    fontFamily: monoFontFamily,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.status.error,
  },
  btnDisabled: {
    opacity: 0.4,
  },
  separator: {
    height: 16,
  },
  entryCard: {
    backgroundColor: colors.bg.subtle,
    borderWidth: 1,
    borderColor: colors.border.default,
    padding: 20,
    gap: 12,
  },
  entryMetaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  timestamp: {
    fontFamily: monoFontFamily,
    fontSize: 11,
    color: colors.text.muted,
  },
  entryMetaRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  localLabel: {
    fontFamily: monoFontFamily,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.text.muted,
  },
  iconBtn: {
    padding: 3,
  },
  entryBody: {
    borderTopWidth: 1,
    borderTopColor: colors.border.default,
    borderStyle: "dashed",
    paddingTop: 12,
    gap: 12,
  },
  urlBlock: {
    gap: 4,
  },
  fieldLabel: {
    fontFamily: monoFontFamily,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.text.dim,
  },
  originalUrl: {
    fontFamily: monoFontFamily,
    fontSize: 12,
    lineHeight: 19,
    color: colors.text.muted,
  },
  linkUrl: {
    fontFamily: monoFontFamily,
    fontSize: 12,
    lineHeight: 19,
    color: colors.accent.primary,
  },
});
