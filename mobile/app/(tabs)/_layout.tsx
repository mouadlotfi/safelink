import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconHistory, IconInfo, IconLink2 } from "@/components/Icons";
import { colors, monoFontFamily } from "@/lib/theme";

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent.primary,
        tabBarInactiveTintColor: "rgba(241, 245, 249, 0.55)",
        tabBarLabelStyle: {
          fontFamily: monoFontFamily,
          fontSize: 10,
          letterSpacing: 1,
          textTransform: "uppercase",
          marginTop: 2,
        },
        tabBarStyle: {
          backgroundColor: colors.bg.main,
          borderTopColor: colors.border.default,
          borderTopWidth: 1,
          height: 58 + bottomInset,
          paddingTop: 8,
          paddingBottom: bottomInset,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Clean",
          tabBarIcon: ({ focused }) => (
            <IconLink2
              size={20}
              color={focused ? colors.accent.primary : "rgba(241, 245, 249, 0.55)"}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "History",
          tabBarIcon: ({ focused }) => (
            <IconHistory
              size={20}
              color={focused ? colors.accent.primary : "rgba(241, 245, 249, 0.55)"}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="info"
        options={{
          title: "Info",
          tabBarIcon: ({ focused }) => (
            <IconInfo
              size={20}
              color={focused ? colors.accent.primary : "rgba(241, 245, 249, 0.55)"}
            />
          ),
        }}
      />
    </Tabs>
  );
}
