import { Platform } from "react-native";
import { DarkTheme as NavigationDarkTheme } from "expo-router";

export const colors = {
  bg: {
    main: "#0a0a0b",
    secondary: "#111113",
    elevated: "#16181d",
    code: "#111113",
    glass: "rgba(10, 10, 11, 0.95)",
    subtle: "rgba(255, 255, 255, 0.05)",
    subtleHover: "rgba(255, 255, 255, 0.1)",
  },
  border: {
    default: "rgba(255, 255, 255, 0.08)",
    strong: "rgba(255, 255, 255, 0.16)",
    accent: "rgba(59, 130, 246, 0.25)",
    accentBadge: "rgba(59, 130, 246, 0.2)",
    danger: "rgba(239, 68, 68, 0.25)",
    dangerButton: "rgba(239, 68, 68, 0.3)",
    success: "rgba(16, 185, 129, 0.3)",
  },
  accent: {
    primary: "#3b82f6",
    hover: "#2563eb",
    light: "#60a5fa",
    soft: "#93c5fd",
    tint: "rgba(59, 130, 246, 0.1)",
    tintStrong: "rgba(59, 130, 246, 0.2)",
  },
  text: {
    white: "#ffffff",
    primary: "#f1f5f9",
    secondary: "#e2e8f0",
    label: "#cbd5e1",
    muted: "#94a3b8",
    dim: "#64748b",
  },
  status: {
    success: "#34d399",
    successBg: "rgba(16, 185, 129, 0.1)",
    successIconBg: "rgba(16, 185, 129, 0.2)",
    error: "#f87171",
    errorText: "#fca5a5",
    errorMuted: "rgba(248, 113, 113, 0.75)",
    errorBg: "rgba(239, 68, 68, 0.08)",
    errorBtnBg: "rgba(239, 68, 68, 0.1)",
    info: "#60a5fa",
    infoBg: "rgba(59, 130, 246, 0.1)",
    infoIconBg: "rgba(59, 130, 246, 0.2)",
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
