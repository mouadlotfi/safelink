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
  readSettings,
  resetSettings,
  saveSettings,
} from "@/lib/settings";
import { colors, layout, monoFontFamily } from "@/lib/theme";

const GITHUB_URL = "https://github.com/mouadlotfi/safelink";

export default function InfoScreen() {
  const { showToast } = useToast();
  const [serverUrl, setServerUrl] = useState(DEFAULT_API_BASE_URL);
  const [apiKey, setApiKey] = useState("");
  const [saving, setSaving] = useState(false);

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  useEffect(() => {
    void readSettings().then((settings) => {
      setServerUrl(settings.apiBaseUrl);
      setApiKey(settings.apiKey);
    });
  }, []);

  const handleSaveSettings = useCallback(async () => {
    setSaving(true);
    try {
      const saved = await saveSettings({ apiBaseUrl: serverUrl, apiKey });
      setServerUrl(saved.apiBaseUrl);
      setApiKey(saved.apiKey);
      emitEvent(APP_EVENTS.STATS_UPDATED);
      await triggerHaptic("success");
      showToast("Server settings saved", "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Invalid settings",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }, [apiKey, serverUrl, showToast]);

  const handleResetSettings = useCallback(async () => {
    const defaults = await resetSettings();
    setServerUrl(defaults.apiBaseUrl);
    setApiKey(defaults.apiKey);
    emitEvent(APP_EVENTS.STATS_UPDATED);
    await triggerHaptic("light");
    showToast("Reset to default Safelink server", "info");
  }, [showToast]);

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

        {/* Server Settings */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Server Connection</Text>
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
              placeholderTextColor="rgba(148, 163, 184, 0.5)"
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
              placeholderTextColor="rgba(148, 163, 184, 0.5)"
              style={styles.input}
            />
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
    color: colors.text.muted,
  },
  card: {
    backgroundColor: colors.bg.secondary,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text.white,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.text.label,
  },
  boldText: {
    fontWeight: "700",
    color: colors.text.white,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "500",
    color: colors.text.muted,
  },
  input: {
    backgroundColor: colors.bg.secondary,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: monoFontFamily,
    fontSize: 13,
    color: colors.text.primary,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  btnPrimary: {
    backgroundColor: colors.accent.primary,
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  btnPrimaryPressed: {
    backgroundColor: colors.accent.hover,
  },
  btnPrimaryText: {
    color: colors.text.white,
    fontSize: 14,
    fontWeight: "500",
  },
  btnSecondary: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border.default,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  btnSecondaryPressed: {
    backgroundColor: colors.bg.subtle,
    borderColor: colors.border.strong,
  },
  btnSecondaryText: {
    color: colors.text.label,
    fontSize: 14,
    fontWeight: "500",
  },
  btnDisabled: {
    opacity: 0.5,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.bg.subtle,
  },
  linkRowPressed: {
    backgroundColor: colors.bg.subtleHover,
    borderColor: colors.border.accent,
  },
  linkRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  linkLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.accent.light,
  },
  versionText: {
    fontSize: 12,
    color: colors.text.dim,
    marginTop: 2,
  },
});
