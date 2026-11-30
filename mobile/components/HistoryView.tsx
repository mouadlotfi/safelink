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
        {topDomains.length > 0 && (
          <View style={styles.domainPills}>
            {topDomains.map((stat) => (
              <View key={stat.domain} style={styles.domainPill}>
                <Text style={styles.domainText}>{stat.domain}</Text>
                <Text style={styles.domainCount}>×{stat.count}</Text>
              </View>
            ))}
          </View>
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
              <Pressable onPress={() => void handleOpen(item.alternativeFrontend!)}>
                <Text style={styles.linkUrl}>{item.alternativeFrontend}</Text>
              </Pressable>
            </View>
          ) : null}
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
    gap: 8,
    marginBottom: 12,
  },
  eyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accent.primary,
  },
  eyebrowText: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.text.muted,
  },
  pageTitle: {
    fontSize: 36,
    fontWeight: "700",
    color: colors.text.white,
    letterSpacing: -0.9,
    marginBottom: 8,
  },
  pageSubtitle: {
    fontSize: 17,
    color: colors.text.muted,
  },
  card: {
    backgroundColor: colors.bg.secondary,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: 16,
    padding: 20,
    gap: 14,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.text.label,
  },
  domainPills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  domainPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.bg.subtle,
  },
  domainText: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.text.label,
  },
  domainCount: {
    fontSize: 11,
    color: colors.text.dim,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.text.label,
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
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: "transparent",
  },
  btnPressed: {
    backgroundColor: colors.bg.subtle,
    borderColor: colors.border.strong,
  },
  btnSecondaryText: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.text.primary,
  },
  btnDanger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border.dangerButton,
    backgroundColor: colors.status.errorBtnBg,
  },
  btnDangerPressed: {
    backgroundColor: "rgba(239, 68, 68, 0.2)",
  },
  btnDangerText: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.status.error,
  },
  btnDisabled: {
    opacity: 0.4,
  },
  separator: {
    height: 14,
  },
  entryCard: {
    backgroundColor: colors.bg.secondary,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: 12,
    padding: 18,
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
    fontSize: 12,
    color: colors.text.muted,
  },
  entryMetaRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  localLabel: {
    fontSize: 11,
    color: colors.text.dim,
  },
  iconBtn: {
    padding: 3,
  },
  urlBlock: {
    gap: 4,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "500",
    color: colors.text.dim,
  },
  originalUrl: {
    fontFamily: monoFontFamily,
    fontSize: 12,
    lineHeight: 18,
    color: colors.text.secondary,
  },
  linkUrl: {
    fontFamily: monoFontFamily,
    fontSize: 12,
    lineHeight: 18,
    color: colors.accent.light,
  },
});
