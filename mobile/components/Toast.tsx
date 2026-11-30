import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/lib/theme";
import { IconCheck, IconCopy, IconX } from "./Icons";

export type ToastType = "success" | "error" | "info";

type ToastItem = {
  id: string;
  message: string;
  type: ToastType;
};

type ToastContextValue = {
  showToast: (message: string, type?: ToastType) => void;
};

const TOAST_DURATION_MS = 3000;

const ToastContext = createContext<ToastContextValue | null>(null);

const paletteByType: Record<
  ToastType,
  { color: string; bg: string; iconBg: string; border: string }
> = {
  success: {
    color: colors.status.success,
    bg: "rgba(16, 185, 129, 0.14)",
    iconBg: colors.status.successIconBg,
    border: colors.border.success,
  },
  error: {
    color: colors.status.error,
    bg: "rgba(239, 68, 68, 0.14)",
    iconBg: "rgba(239, 68, 68, 0.2)",
    border: colors.border.dangerButton,
  },
  info: {
    color: colors.status.info,
    bg: "rgba(59, 130, 246, 0.14)",
    iconBg: colors.status.infoIconBg,
    border: colors.border.accent,
  },
};

function ToastBubble({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;
  const palette = paletteByType[item.type];

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, translateY]);

  return (
    <Animated.View
      style={[
        styles.toastCard,
        {
          borderColor: palette.border,
          backgroundColor: "#121418",
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: palette.iconBg }]}>
        {item.type === "success" && (
          <IconCheck size={16} color={palette.color} />
        )}
        {item.type === "info" && <IconCopy size={16} color={palette.color} />}
        {item.type === "error" && <IconX size={16} color={palette.color} />}
      </View>
      <Text style={styles.toastText} numberOfLines={3}>
        {item.message}
      </Text>
      <Pressable onPress={() => onDismiss(item.id)} hitSlop={8}>
        <IconX size={15} color={colors.text.dim} />
      </Pressable>
    </Animated.View>
  );
}

/** Provides floating toast notifications matching Safelink web's pill styling. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const insets = useSafeAreaInsets();
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = "success") => {
      const id = `toast-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, type }]);

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, TOAST_DURATION_MS);
      timersRef.current.set(id, timer);
    },
    []
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toasts.length > 0 && (
        <View
          pointerEvents="box-none"
          style={[styles.container, { bottom: Math.max(insets.bottom, 12) + 72 }]}
        >
          {toasts.map((item) => (
            <ToastBubble key={item.id} item={item} onDismiss={dismissToast} />
          ))}
        </View>
      )}
    </ToastContext.Provider>
  );
}

/** Access toast notification helper (`showToast`) from any child component. */
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 16,
    right: 16,
    alignItems: "center",
    gap: 8,
    zIndex: 100,
  },
  toastCard: {
    width: "100%",
    maxWidth: 440,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOpacity: 0.55,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  toastText: {
    flex: 1,
    color: colors.text.white,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 19,
  },
});
