const { withGradleProperties } = require("@expo/config-plugins");

/**
 * Configures Android Gradle properties for fast builds and minimal APK size:
 * - Target arm64-v8a only (skips x86/x86_64 emulator ABIs and legacy 32-bit ARM).
 * - Compress native .so libraries inside the APK (useLegacyPackaging=true).
 * - Enable R8 minification, resource shrinking, PNG crunching, and Gradle build cache.
 * - Disable unused Fresco GIF/WebP decoders and dev-client network inspector.
 */
const GRADLE_OVERRIDES = {
  reactNativeArchitectures: "arm64-v8a",
  "expo.useLegacyPackaging": "true",
  "android.enableMinifyInReleaseBuilds": "true",
  "android.enableShrinkResourcesInReleaseBuilds": "true",
  "android.enablePngCrunchInReleaseBuilds": "true",
  "expo.gif.enabled": "false",
  "expo.webp.enabled": "false",
  "org.gradle.caching": "true",
  "org.gradle.jvmargs": "-Xmx3072m -XX:MaxMetaspaceSize=512m",
  EX_DEV_CLIENT_NETWORK_INSPECTOR: "false",
};

module.exports = function withAndroidOptimization(config) {
  return withGradleProperties(config, (cfg) => {
    const props = cfg.modResults;
    for (const [key, value] of Object.entries(GRADLE_OVERRIDES)) {
      const existing = props.find(
        (item) => item.type === "property" && item.key === key
      );
      if (existing) {
        existing.value = value;
      } else {
        props.push({ type: "property", key, value });
      }
    }
    return cfg;
  });
};
