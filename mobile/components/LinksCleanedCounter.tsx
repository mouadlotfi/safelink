import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, AppState, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { fetchStats } from "@/lib/api-client";
import { APP_EVENTS, subscribeEvent } from "@/lib/events";
import { colors } from "@/lib/theme";

const numberFormatter = new Intl.NumberFormat("en-US");

/** Mirrors the web LinksCleanedCounter card with pulsing blue dot and radial orb. */
export function LinksCleanedCounter({ compactWidth }: { compactWidth?: boolean }) {
  const [linksCleaned, setLinksCleaned] = useState<number | null>(null);
  const pulseAnim = useRef(new Animated.Value(0.45)).current;

  const refreshStats = useCallback(async () => {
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

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.4,
          duration: 1200,
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();

    return () => {
      unsubscribeEvent();
      subscription.remove();
      pulseLoop.stop();
    };
  }, [pulseAnim, refreshStats]);

  return (
    <View
      style={[styles.card, compactWidth && styles.cardCompact]}
      accessibilityLabel="Links cleaned site-wide"
    >
      <View style={styles.dotHalo}>
        <Animated.View style={[styles.pulseDot, { opacity: pulseAnim }]} />
      </View>

      <View style={styles.orbCircle}>
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <Defs>
            <RadialGradient id="safelinkOrb" cx="35%" cy="30%" r="68%">
              <Stop offset="0%" stopColor="rgba(96, 165, 250, 0.45)" />
              <Stop offset="58%" stopColor="rgba(30, 41, 59, 0.35)" />
              <Stop offset="100%" stopColor="rgba(15, 23, 42, 0.75)" />
            </RadialGradient>
          </Defs>
          <Circle cx="12" cy="12" r="12" fill="url(#safelinkOrb)" />
        </Svg>
      </View>

      <View style={styles.content}>
        <Text style={styles.label}>LINKS CLEANED</Text>
        <Text style={styles.value}>
          {linksCleaned === null ? "..." : numberFormatter.format(linksCleaned)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.bg.secondary,
    borderWidth: 1,
    borderColor: colors.border.default,
    width: "100%",
  },
  cardCompact: {
    width: 220,
  },
  dotHalo: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "rgba(59, 130, 246, 0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent.primary,
  },
  orbCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accent.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    flex: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.7,
    color: colors.text.muted,
  },
  value: {
    marginTop: 2,
    fontSize: 24,
    fontWeight: "700",
    lineHeight: 26,
    color: colors.text.white,
    letterSpacing: -0.5,
  },
});
