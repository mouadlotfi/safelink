import { Link, Stack } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { colors, monoFontFamily } from "@/lib/theme";

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Not Found" }} />
      <View style={styles.container}>
        <Text style={styles.title}>This screen does not exist.</Text>
        <Link href="/(tabs)" style={styles.link}>
          <Text style={styles.linkText}>Go to Clean URLs</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg.main,
    padding: 24,
  },
  title: {
    fontFamily: monoFontFamily,
    fontSize: 14,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.text.primary,
  },
  link: {
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: colors.accent.tint,
    borderWidth: 1,
    borderColor: colors.border.accent,
  },
  linkText: {
    fontFamily: monoFontFamily,
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.accent.light,
  },
});
