import { Platform, Share } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import * as Linking from "expo-linking";
import { isSafeHttpUrl } from "./url-extract";

/** Trigger subtle tactile feedback on native platforms without throwing on web. */
export async function triggerHaptic(kind: "success" | "light" = "light"): Promise<void> {
  if (Platform.OS === "web") return;

  try {
    if (Platform.OS === "android") {
      await Haptics.performAndroidHapticsAsync(
        kind === "success"
          ? Haptics.AndroidHaptics.Confirm
          : Haptics.AndroidHaptics.Virtual_Key
      );
      return;
    }

    if (kind === "success") {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Ignore haptic failures on unsupported hardware
  }
}

/** Copy text to the device clipboard. */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  return Clipboard.setStringAsync(text);
}

/** Read plain text from the device clipboard. */
export async function readFromClipboard(): Promise<string> {
  return Clipboard.getStringAsync();
}

/** Open an HTTP/HTTPS URL in the system browser after protocol verification. */
export async function openSafeUrl(url: string): Promise<boolean> {
  if (!isSafeHttpUrl(url)) {
    return false;
  }
  await Linking.openURL(url);
  return true;
}

/** Share text or a URL using the native share sheet, falling back to clipboard on web. */
export async function shareText(message: string, title?: string): Promise<"shared" | "copied" | "dismissed"> {
  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: message });
        return "shared";
      } catch {
        // Fall through to clipboard copy if web share is blocked or unsupported
      }
    }
    await copyToClipboard(message);
    return "copied";
  }

  const result = await Share.share(
    { message, title },
    title ? { dialogTitle: title } : undefined
  );
  return result.action === Share.dismissedAction ? "dismissed" : "shared";
}
