import React, { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Constants from "expo-constants";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  IconArrowUpRight,
  IconGitHub,
  IconGlobe,
  IconShare,
} from "@/components/Icons";
import { useToast } from "@/components/Toast";
import { APP_EVENTS, emitEvent } from "@/lib/events";
import { openSafeUrl, triggerHaptic } from "@/lib/native";
import {
  DEFAULT_API_BASE_URL,
  ensurePersonalCountSeeded,
  readPersonalCleanedCount,
  readSettings,
  resetSettings,
  saveSettings,
  type StatsSource,
} from "@/lib/settings";
import { colors, layout, monoFontFamily } from "@/lib/theme";

const GITHUB_URL = "https://github.com/mouadlotfi/safelink";

export default function InfoScreen() {
  const { showToast } = useToast();
  const [serverUrl, setServerUrl] = useState(DEFAULT_API_BASE_URL);
  const [apiKey, setApiKey] = useState("");
  const [statsSource, setStatsSource] = useState<StatsSource>("global");
  const [personalCount, setPersonalCount] = useState(0);
  const [saving, setSaving] = useState(false);

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  useEffect(() => {
    void (async () => {
      const settings = await readSettings();
      setServerUrl(settings.apiBaseUrl);
      setApiKey(settings.apiKey);
      setStatsSource(settings.statsSource);
      setPersonalCount(
        settings.statsSource === "personal"
          ? await ensurePersonalCountSeeded()
          : await readPersonalCleanedCount()
      );
    })();
  }, []);

  const handleSaveSettings = useCallback(async () => {
    setSaving(true);
    try {
      const saved = await saveSettings({
        apiBaseUrl: serverUrl,
        apiKey,
        statsSource,
      });
      setServerUrl(saved.apiBaseUrl);
      setApiKey(saved.apiKey);
      setStatsSource(saved.statsSource);
      setPersonalCount(
        saved.statsSource === "personal"
          ? await ensurePersonalCountSeeded()
          : await readPersonalCleanedCount()
      );
      emitEvent(APP_EVENTS.STATS_UPDATED);
      await triggerHaptic("success");
      showToast("Settings saved", "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Invalid settings",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }, [apiKey, serverUrl, showToast, statsSource]);

  const handleResetSettings = useCallback(async () => {
    const defaults = await resetSettings();
    setServerUrl(defaults.apiBaseUrl);
    setApiKey(defaults.apiKey);
    setStatsSource(defaults.statsSource);
    setPersonalCount(await readPersonalCleanedCount());
    emitEvent(APP_EVENTS.STATS_UPDATED);
    await triggerHaptic("light");
    showToast("Reset to defaults", "info");
  }, [showToast]);

  const handleSelectStatsSource = useCallback(async (source: StatsSource) => {
    setStatsSource(source);
    if (source === "personal") {
      setPersonalCount(await ensurePersonalCountSeeded());
    }
  }, []);

  const handleOpenLink = useCallback(
    async (url: string) => {
      try {
        const opened = await openSafeUrl(url);
        if (!opened) {
          showToast("Unable to open link", "error");
        }
      } catch {
        showToast("Unable to open link", "error");
      }
    },
    [showToast]
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.eyebrowRow}>
            <View style={styles.eyebrowDot} />
            <Text style={styles.eyebrowText}>Safelink</Text>
          </View>
          <Text style={styles.title}>Info</Text>
          <Text style={styles.subtitle}>Cleaner links, fewer trackers</Text>
        </View>

        {/* About */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>About Safelink</Text>
          <Text style={styles.bodyText}>
            Safelink removes tracking parameters from the links you share and
            offers alternative URLs for supported websites.
          </Text>
        </View>

        {/* Android Share Sheet */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <IconShare size={18} color={colors.accent.light} />
            <Text style={styles.cardTitle}>Android Share Sheet</Text>
          </View>
          <Text style={styles.bodyText}>
            From Chrome, YouTube, Reddit, Instagram, or any app, tap{" "}
            <Text style={styles.boldText}>Share</Text> and choose{" "}
            <Text style={styles.boldText}>Safelink</Text>. The link opens
            directly here and cleans automatically.
          </Text>
        </View>

        {/* Settings */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Settings</Text>
          <Text style={styles.bodyText}>
            Connects directly to your Safelink instance. Override this if you
            self-host on a different domain.
          </Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Instance URL</Text>
            <TextInput
              value={serverUrl}
              onChangeText={setServerUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder={DEFAULT_API_BASE_URL}
              placeholderTextColor="rgba(241, 245, 249, 0.43)"
              style={styles.input}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>API Key (optional)</Text>
            <TextInput
              value={apiKey}
              onChangeText={setApiKey}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              placeholder="x-api-key for higher rate limits"
              placeholderTextColor="rgba(241, 245, 249, 0.43)"
              style={styles.input}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Links cleaned</Text>

            <Pressable
              onPress={() => void handleSelectStatsSource("global")}
              accessibilityRole="radio"
              accessibilityState={{ selected: statsSource === "global" }}
              style={({ pressed }) => [
                styles.optionRow,
                statsSource === "global" && styles.optionRowActive,
                pressed && styles.optionRowPressed,
              ]}
            >
              <View
                style={[
                  styles.radio,
                  statsSource === "global" && styles.radioActive,
                ]}
              >
                {statsSource === "global" && <View style={styles.radioDot} />}
              </View>
              <View style={styles.optionText}>
                <Text style={styles.optionTitle}>Global</Text>
                <Text style={styles.optionDescription}>
                  Use the selected server’s site-wide count.
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => void handleSelectStatsSource("personal")}
              accessibilityRole="radio"
              accessibilityState={{ selected: statsSource === "personal" }}
              style={({ pressed }) => [
                styles.optionRow,
                statsSource === "personal" && styles.optionRowActive,
                pressed && styles.optionRowPressed,
              ]}
            >
              <View
                style={[
                  styles.radio,
                  statsSource === "personal" && styles.radioActive,
                ]}
              >
                {statsSource === "personal" && <View style={styles.radioDot} />}
              </View>
              <View style={styles.optionText}>
                <Text style={styles.optionTitle}>Mine</Text>
                <Text style={styles.optionDescription}>
                  Count links cleaned by this device.
                </Text>
              </View>
            </Pressable>

            <Text style={styles.helperText}>
              Your current count: {personalCount}
            </Text>
          </View>

          <View style={styles.buttonRow}>
            <Pressable
              onPress={() => void handleSaveSettings()}
              disabled={saving}
              style={({ pressed }) => [
                styles.btnPrimary,
                pressed && styles.btnPrimaryPressed,
                saving && styles.btnDisabled,
              ]}
            >
              <Text style={styles.btnPrimaryText}>Save</Text>
            </Pressable>

            <Pressable
              onPress={() => void handleResetSettings()}
              style={({ pressed }) => [
                styles.btnSecondary,
                pressed && styles.btnSecondaryPressed,
              ]}
            >
              <Text style={styles.btnSecondaryText}>Reset Default</Text>
            </Pressable>
          </View>
        </View>

        {/* Links */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Links</Text>

          <Pressable
            onPress={() => void handleOpenLink(DEFAULT_API_BASE_URL)}
            style={({ pressed }) => [
              styles.linkRow,
              pressed && styles.linkRowPressed,
            ]}
          >
            <View style={styles.linkRowLeft}>
              <IconGlobe size={16} color={colors.accent.light} />
              <Text style={styles.linkLabel}>Safelink Web</Text>
            </View>
            <IconArrowUpRight size={15} color={colors.text.dim} />
          </Pressable>

          <Pressable
            onPress={() => void handleOpenLink(GITHUB_URL)}
            style={({ pressed }) => [
              styles.linkRow,
              pressed && styles.linkRowPressed,
            ]}
          >
            <View style={styles.linkRowLeft}>
              <IconGitHub size={16} color={colors.accent.light} />
              <Text style={styles.linkLabel}>GitHub</Text>
            </View>
            <IconArrowUpRight size={15} color={colors.text.dim} />
          </Pressable>

          <Text style={styles.versionText}>Version {appVersion}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg.main,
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
  header: {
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
  title: {
    fontFamily: monoFontFamily,
    fontSize: 30,
    textTransform: "uppercase",
    color: colors.text.primary,
    letterSpacing: -0.5,
    lineHeight: 38,
    marginBottom: 10,
  },
  subtitle: {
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
    gap: 12,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: {
    fontFamily: monoFontFamily,
    fontSize: 13,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.text.primary,
  },
  bodyText: {
    fontFamily: monoFontFamily,
    fontSize: 13,
    lineHeight: 21,
    color: colors.text.muted,
  },
  boldText: {
    fontWeight: "700",
    color: colors.text.primary,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontFamily: monoFontFamily,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.text.muted,
  },
  input: {
    backgroundColor: colors.bg.input,
    borderWidth: 1,
    borderColor: colors.border.default,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: monoFontFamily,
    fontSize: 13,
    color: colors.text.primary,
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.bg.input,
  },
  optionRowActive: {
    borderColor: colors.border.active,
    backgroundColor: colors.accent.tint,
  },
  optionRowPressed: {
    backgroundColor: colors.bg.subtleHover,
  },
  radio: {
    width: 14,
    height: 14,
    marginTop: 2,
    borderWidth: 1,
    borderColor: colors.border.default,
    alignItems: "center",
    justifyContent: "center",
  },
  radioActive: {
    borderColor: colors.accent.primary,
  },
  radioDot: {
    width: 6,
    height: 6,
    backgroundColor: colors.accent.primary,
  },
  optionText: {
    flex: 1,
    gap: 4,
  },
  optionTitle: {
    fontFamily: monoFontFamily,
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.text.primary,
  },
  optionDescription: {
    fontFamily: monoFontFamily,
    fontSize: 12,
    lineHeight: 18,
    color: colors.text.muted,
  },
  helperText: {
    fontFamily: monoFontFamily,
    fontSize: 12,
    lineHeight: 18,
    color: colors.text.muted,
  },
  buttonRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  btnPrimary: {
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
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: "rgba(255, 255, 255, 0.02)",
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
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: "rgba(255, 255, 255, 0.02)",
  },
  linkRowPressed: {
    backgroundColor: colors.bg.subtleHover,
    borderColor: colors.border.accentHover,
  },
  linkRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  linkLabel: {
    fontFamily: monoFontFamily,
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.accent.primary,
  },
  versionText: {
    fontFamily: monoFontFamily,
    fontSize: 12,
    color: colors.text.muted,
    marginTop: 2,
  },
});
