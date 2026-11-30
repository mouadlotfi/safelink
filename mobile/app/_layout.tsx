import { useEffect } from "react";
import { Platform } from "react-native";
import { Stack, ThemeProvider, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { ShareIntentProvider, useShareIntentContext } from "expo-share-intent";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "@/components/Toast";
import { safelinkNavigationTheme } from "@/lib/theme";

export { ErrorBoundary } from "expo-router";

export const unstable_settings = {
  anchor: "(tabs)",
};

SplashScreen.preventAutoHideAsync();

function ShareIntentNavigator() {
  const router = useRouter();
  const { hasShareIntent } = useShareIntentContext();

  useEffect(() => {
    if (hasShareIntent) {
      router.replace("/(tabs)");
    }
  }, [hasShareIntent, router]);

  return null;
}

export default function RootLayout() {
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  return (
    <SafeAreaProvider>
      <ShareIntentProvider
        options={{
          disabled: Platform.OS === "web",
          resetOnBackground: true,
        }}
      >
        <ThemeProvider value={safelinkNavigationTheme}>
          <ToastProvider>
            <StatusBar style="light" />
            <ShareIntentNavigator />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" />
            </Stack>
          </ToastProvider>
        </ThemeProvider>
      </ShareIntentProvider>
    </SafeAreaProvider>
  );
}
