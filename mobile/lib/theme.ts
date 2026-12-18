import { Platform } from "react-native";
import { DarkTheme as NavigationDarkTheme } from "expo-router";

export const colors = {
  bg: {
    main: "#0a0a0b",
    secondary: "#111113",
    elevated: "#16181d",
    code: "rgba(255, 255, 255, 0.02)",
    glass: "#0a0a0b",
    input: "rgba(255, 255, 255, 0.015)",
    subtle: "rgba(255, 255, 255, 0.02)",
    subtleHover: "rgba(255, 255, 255, 0.06)",
  },
  border: {
    default: "rgba(255, 255, 255, 0.10)",
    strong: "rgba(255, 255, 255, 0.16)",
    active: "rgba(59, 130, 246, 0.45)",
    accent: "rgba(59, 130, 246, 0.25)",
    accentBadge: "rgba(59, 130, 246, 0.16)",
    accentHover: "rgba(59, 130, 246, 0.34)",
    danger: "rgba(248, 113, 113, 0.2)",
    dangerButton: "rgba(248, 113, 113, 0.28)",
    success: "rgba(52, 211, 153, 0.3)",
  },
  accent: {
    primary: "#3b82f6",
    hover: "#2563eb",
    pressed: "#1d4ed8",
    light: "#60a5fa",
    soft: "#93c5fd",
    tint: "rgba(59, 130, 246, 0.07)",
    tintStrong: "rgba(59, 130, 246, 0.09)",
  },
  text: {
    white: "#ffffff",
    primary: "#f1f5f9",
    secondary: "rgba(241, 245, 249, 0.84)",
    label: "rgba(241, 245, 249, 0.78)",
    muted: "rgba(241, 245, 249, 0.58)",
    dim: "rgba(241, 245, 249, 0.52)",
  },
  status: {
    success: "#34d399",
    successBg: "rgba(52, 211, 153, 0.07)",
    successIconBg: "rgba(52, 211, 153, 0.08)",
    error: "#f87171",
    errorText: "#fca5a5",
    errorMuted: "rgba(248, 113, 113, 0.7)",
    errorBg: "rgba(248, 113, 113, 0.05)",
    errorBtnBg: "rgba(248, 113, 113, 0.06)",
    info: "#60a5fa",
    infoBg: "rgba(59, 130, 246, 0.07)",
    infoIconBg: "rgba(59, 130, 246, 0.08)",
  },
} as const;

export const layout = {
  maxContentWidth: 860,
} as const;

export const monoFontFamily = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "'SF Mono', Monaco, 'Cascadia Code', 'Roboto Mono', Consolas, monospace",
});

export const safelinkNavigationTheme = {
  ...NavigationDarkTheme,
  dark: true,
  colors: {
    ...NavigationDarkTheme.colors,
    primary: colors.accent.primary,
    background: colors.bg.main,
    card: colors.bg.secondary,
    text: colors.text.primary,
    border: colors.border.default,
    notification: colors.accent.primary,
  },
};
