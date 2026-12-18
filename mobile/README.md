# Safelink Android App (`mobile/`)

Expo (React Native) Android client for [Safelink](https://safelink.mouadlotfi.com).

[<img src="../public/obtainium-badge.png" alt="Get it on Obtainium" height="64" />](https://apps.obtainium.imranr.dev/redirect?r=obtainium://add/https://github.com/mouadlotfi/safelink)

## Features

- **Clean URLs & Freeform Text**: Strips tracking parameters (`utm_*`, `fbclid`, `si`, etc.) and expands shortened links.
- **Alternative Frontends**: Surfaces privacy-friendly alternatives (Invidious, Redlib, Nitter, Imginn, etc.).
- **Android Share Sheet Integration**: Share links directly from Chrome, YouTube, Reddit, or Instagram into Safelink to clean them automatically.
- **Local History**: Stores up to 400 cleaned links locally via AsyncStorage with 30-day auto-expiry, top-domain badges, and JSON export.
- **Custom Server Support**: Defaults to `https://safelink.mouadlotfi.com` and lets you configure a self-hosted instance or `x-api-key` in the Info tab.

---

## Previewing Without Installing Every Time

### 1. Browser Preview in GitHub Codespaces (Fastest UI/Logic Check)

```bash
cd mobile
BROWSER=none npx expo start --web
```

`BROWSER=none` prevents Expo CLI from trying to invoke `xdg-open` inside the headless Codespaces container. Codespaces automatically detects port `8081` — open the forwarded port URL in your browser to interact with the UI live with hot reload.

> **Note**: Native Android Share Sheet intents (`expo-share-intent`) and haptics are automatically disabled in web mode.

### 2. Live Phone Preview via Expo Go (Tunnel Mode for Codespaces)

Install **Expo Go** on your Android phone, then run:

```bash
cd mobile
npx expo start --tunnel
```

Scan the QR code in Expo Go. Changes hot-reload on your phone in seconds without building an APK. *(Note: testing the Android Share Sheet requires a compiled APK because Expo Go does not register Safelink's custom Android Intent filter.)*

### 3. Build a Standalone Debug APK via GitHub Actions

Run the **Android APK Release** workflow manually from the GitHub **Actions** tab with `build_type = debug`, then download the `safelink-android-apk` artifact to test Share Sheet integration.

---

## Obtainium Auto-Update Setup (Sideloading)

The `.github/workflows/android-release.yml` workflow builds a single `arm64-v8a` APK (`safelink-vX.Y.Z-arm64-v8a.apk`), syncs `expo.version` and `expo.android.versionCode`, and verifies the APK signature before publishing.

- **Automatic patch releases**: Pushing to `main` with changes under `mobile/` publishes the next patch version (e.g. `v1.0.0` → `v1.0.1`) as a GitHub Release titled `Safelink X.Y.Z`, with notes from the matching `## X.Y.Z` section of `mobile/CHANGELOG.md`. Add that changelog entry before pushing — the release fails if it is missing.
- **Explicit releases**: Push a `vX.Y.Z` tag (`v1.0.0`, `v1.1.0`, ...) for minor/major or specific versions, with a matching `## X.Y.Z` section in `mobile/CHANGELOG.md` too. Pushes that only change backend or docs are skipped; workflow-only changes build only the Actions artifact. Manual `workflow_dispatch` runs also build only the Actions artifact (debug or release) and do not publish a GitHub Release.

### One-Time Signing Keystore Setup

Android requires consistent signing keys across updates so Obtainium can upgrade the app in place without uninstalling *(do not mix manual `debug` workflow APKs with `release` Obtainium updates without uninstalling first)*:

```bash
keytool -genkeypair -v -storetype PKCS12 \
  -keystore safelink-release.keystore \
  -alias safelink \
  -keyalg RSA -keysize 2048 -validity 10000

base64 -w 0 safelink-release.keystore
```

If `keytool` is not installed locally (e.g., inside Codespaces), run it via Docker instead:

```bash
docker run --rm -it -v "$PWD:/work" -w /work eclipse-temurin:17-jdk \
  keytool -genkeypair -v -storetype PKCS12 \
  -keystore safelink-release.keystore \
  -alias safelink \
  -keyalg RSA -keysize 2048 -validity 10000

base64 -w 0 safelink-release.keystore
```

Add these 4 repository secrets in **GitHub → Settings → Secrets and variables → Actions**:

| Secret | Value |
|---|---|
| `KEYSTORE_BASE64` | Base64 output from above |
| `KEYSTORE_PASSWORD` | Keystore password you entered |
| `KEYSTORE_ALIAS` | `safelink` |
| `KEYSTORE_KEY_PASSWORD` | Key password you entered |

Then either push a `mobile/` change to `main` (automatic patch release) or tag and push an explicit version:

```bash
git tag v1.0.0
git push origin v1.0.0
```

### Add to Obtainium

1. Open **Obtainium** on Android → **Add App**.
2. Enter `https://github.com/mouadlotfi/safelink`.
3. Obtainium automatically detects GitHub Releases and the single `safelink-v*-arm64-v8a.apk` asset.

---

## Local Checks

```bash
cd mobile
npm run typecheck
bun test
```
