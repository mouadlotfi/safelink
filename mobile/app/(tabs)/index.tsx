import React, { useCallback, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinksCleanedCounter } from "@/components/LinksCleanedCounter";
import { UrlProcessor } from "@/components/UrlProcessor";
import { APP_EVENTS, emitEvent } from "@/lib/events";
import { colors, layout } from "@/lib/theme";

export default function CleanScreen() {
  const [refreshing, setRefreshing] = useState(false);
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    emitEvent(APP_EVENTS.STATS_UPDATED);
    setTimeout(() => setRefreshing(false), 350);
  }, []);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.accent.primary}
              colors={[colors.accent.primary]}
            />
          }
        >
          <View style={[styles.headerRow, isWide && styles.headerRowWide]}>
            <View style={isWide ? styles.headerTextWide : undefined}>
              <View style={styles.eyebrowRow}>
                <View style={styles.eyebrowDot} />
                <Text style={styles.eyebrowText}>Safelink</Text>
              </View>
              <Text style={styles.title}>Clean URLs</Text>
              <Text style={styles.subtitle}>
                Remove trackers and discover alternative URLs
              </Text>
            </View>

            <LinksCleanedCounter compactWidth={isWide} />
          </View>

          <UrlProcessor />

          <View style={styles.footerCard}>
            <Text style={styles.footerTitle}>
              Cleaner links, private alternatives
            </Text>
            <Text style={styles.footerText}>
              Safelink removes tracking parameters and, when available, gives
              you an alternative URL for the same content.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg.main,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    width: "100%",
    maxWidth: layout.maxContentWidth,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 32,
    gap: 24,
  },
  headerRow: {
    gap: 20,
  },
  headerRowWide: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  headerTextWide: {
    flex: 1,
    paddingRight: 16,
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
  title: {
    fontSize: 36,
    fontWeight: "700",
    color: colors.text.white,
    letterSpacing: -0.9,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 17,
    lineHeight: 24,
    color: colors.text.muted,
  },
  footerCard: {
    backgroundColor: colors.bg.secondary,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: 16,
    padding: 20,
    gap: 8,
  },
  footerTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text.secondary,
  },
  footerText: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.text.muted,
  },
});
