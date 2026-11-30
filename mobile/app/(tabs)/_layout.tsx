import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconHistory, IconInfo, IconLink2 } from "@/components/Icons";
import { colors } from "@/lib/theme";

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent.light,
        tabBarInactiveTintColor: colors.text.muted,
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "500",
          marginBottom: 2,
        },
        tabBarStyle: {
          backgroundColor: colors.bg.glass,
          borderTopColor: colors.border.default,
          borderTopWidth: 1,
          height: 58 + bottomInset,
          paddingTop: 6,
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
              color={focused ? colors.accent.primary : colors.text.muted}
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
              color={focused ? colors.accent.primary : colors.text.muted}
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
              color={focused ? colors.accent.primary : colors.text.muted}
            />
          ),
        }}
      />
    </Tabs>
  );
}
