# Money Manager — mobile app (Expo / React Native)

The native iOS and Android app. It is a real React Native app (native tabs, native date pickers, share sheet, haptics), not a web view.

All the money logic — balances, budgets, bills, goals, split-expense maths, backup format — lives in [`../shared`](../shared) and is used by both this app and the web app, so a fix there fixes both. It is covered by unit tests (`npm test` in the repo root).

- **Expo SDK 58**, Expo Router (file-based routes in `src/app`)
- **Storage:** on-device SQLite key-value store (`expo-sqlite/kv-store`). Nothing leaves the phone.
- **OTA updates:** `expo-updates` + EAS Update

## Run it

```bash
cd mobile
npm install
npx expo start
```

Install **Expo Go** on your phone and scan the QR code (same Wi-Fi), or press `w` to open it in a browser. Every native module the app uses (SQLite, date picker, haptics, sharing, file picker) is included in Expo Go, so no custom build is needed to try it.

To test OTA updates, install a **preview build** (`npx eas-cli@latest build --profile preview --platform android`): release-style builds fetch updates on launch, while development builds load code from your computer.

## Layout

```
src/app/                 routes (screens)
  (tabs)/                Home · Activity · Split · More, each with its own stack
  transaction.tsx …      forms, presented as modal sheets
src/components/          UI kit (ui.tsx), charts, rows, date picker
src/lib/                 store (wraps shared/store-core), theme, storage, files, OTA check
../shared/               money logic shared with the web app
```

## Over-the-air (OTA) updates with EAS

`expo-updates` is installed and the app checks for updates when it comes to the foreground and offers a **Restart** button once one has downloaded (`src/lib/updates.ts`). To connect it to your Expo account (one-time):

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest init                 # creates the EAS project, adds its id to app.json
npx eas-cli@latest build:configure      # creates eas.json (development / preview / production)
npx eas-cli@latest update:configure     # sets the update URL, runtime version and build channels
```

Then:

```bash
# 1. Build once per native change (installs on phones / goes to the stores)
npx eas-cli@latest build --profile preview --platform android

# 2. Ship JS/UI changes instantly to installed builds on that channel
npx eas-cli@latest update --channel preview --environment preview --message "Fix budget rounding"
```

An OTA update can only change JavaScript, styles and images. Adding a native module or changing `app.json` plugins needs a new build **and a higher `version` in `app.json`**, so that updates never reach an app missing that native code. Updates download in the background; users get them on the next launch, or immediately if they tap **Restart**.

## Before publishing to the stores

- The app id is `com.moneymanager477.app` (`android.package` and `ios.bundleIdentifier` in `app.json`). Never change it after the first store release.
- `npx eas-cli@latest build --profile production` then `npx eas-cli@latest submit`.

## Checks

```bash
npx tsc --noEmit          # typecheck (includes ../shared)
npx expo-doctor           # dependency / config check
npx expo export --platform android --platform ios   # make sure the native bundles build
```
