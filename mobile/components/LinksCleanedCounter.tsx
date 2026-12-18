import React, { useCallback, useEffect, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import { fetchStats } from "@/lib/api-client";
import { APP_EVENTS, subscribeEvent } from "@/lib/events";
import {
  ensurePersonalCountSeeded,
  readSettings,
  type StatsSource,
} from "@/lib/settings";
import { colors, monoFontFamily } from "@/lib/theme";

const numberFormatter = new Intl.NumberFormat("en-US");

/** Mirrors the web LinksCleanedCounter card: global or personal count, accent marker. */
export function LinksCleanedCounter({ compactWidth }: { compactWidth?: boolean }) {
  const [statsSource, setStatsSource] = useState<StatsSource>("global");
  const [linksCleaned, setLinksCleaned] = useState<number | null>(null);
  const [personalCount, setPersonalCount] = useState(0);

  const refreshStats = useCallback(async () => {
    const settings = await readSettings();
    setStatsSource(settings.statsSource);

    if (settings.statsSource === "personal") {
      setPersonalCount(await ensurePersonalCountSeeded());
      return;
    }

    try {
      const stats = await fetchStats();
      setLinksCleaned(stats.linksCleaned);
    } catch {
      setLinksCleaned((current) => current ?? 0);
    }
  }, []);

  useEffect(() => {
    void refreshStats();

    const unsubscribeEvent = subscribeEvent(APP_EVENTS.STATS_UPDATED, () => {
      void refreshStats();
    });

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void refreshStats();
      }
    });

    return () => {
      unsubscribeEvent();
      subscription.remove();
    };
  }, [refreshStats]);

  const isPersonal = statsSource === "personal";
  const value = isPersonal
    ? numberFormatter.format(personalCount)
    : linksCleaned === null
      ? "..."
      : numberFormatter.format(linksCleaned);

  return (
    <View
      style={[styles.card, compactWidth && styles.cardCompact]}
      accessibilityLabel={isPersonal ? "Links cleaned by you" : "Links cleaned site-wide"}
    >
      <Text style={styles.label}>
        {isPersonal ? "Your links cleaned" : "Links cleaned"}
      </Text>
      <Text style={styles.value}>{value}</Text>
      <View style={styles.marker} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: "relative",
    padding: 16,
    backgroundColor: colors.bg.secondary,
    borderWidth: 1,
    borderColor: colors.border.default,
    width: "100%",
  },
  cardCompact: {
    width: 220,
  },
  label: {
    fontFamily: monoFontFamily,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.text.muted,
  },
  value: {
    marginTop: 8,
    fontFamily: monoFontFamily,
    fontSize: 24,
    lineHeight: 26,
    letterSpacing: -0.5,
    color: colors.text.primary,
  },
  marker: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 6,
    height: 6,
    backgroundColor: colors.accent.primary,
    shadowColor: colors.accent.primary,
    shadowOpacity: 0.6,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
});
