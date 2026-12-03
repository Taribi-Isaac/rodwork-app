# RodworkApp (Milestone 8)

Bare React Native (**0.88.1**, TypeScript) customer mobile app for Rodwork.

## Requirements

- **Node.js ≥ 22.13** (see `.nvmrc` → `22`; use `nvm use`)
- Xcode + CocoaPods (iOS)
- Android Studio + emulator (Android)
- Backend on port **8000** (`php artisan serve --host=0.0.0.0 --port=8000`)

## Run

```bash
cd app
nvm use
npm install
# iOS
cd ios && bundle install && LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 bundle exec pod install && cd ..
npm run ios
# Android
npm run android
```

## Pointing at the backend

`src/config/api.ts` resolves at runtime via `resolveApiBaseUrl`:

| Runtime | `API_BASE_URL` |
|---------|----------------|
| Dev override (`src/config/dev-override.ts`) | Wins first if set (LAN IP safety net; keep `null` in git) |
| Android emulator | `http://10.0.2.2:8000` |
| Android physical (`__DEV__`) | `http://localhost:8000` — requires `adb reverse tcp:8000 tcp:8000` |
| iOS simulator | `http://localhost:8000` |
| Production | unset until build-time env is wired |

### Physical Android (TECNO) retest — prefer adb reverse

```bash
# Terminal A — backend MUST bind 0.0.0.0 (not only 127.0.0.1 / LAN IP)
cd backend && php artisan serve --host=0.0.0.0 --port=8000

# Terminal B — reverse + install
adb devices -l
adb reverse tcp:8000 tcp:8000
adb reverse --list   # expect: tcp:8000 tcp:8000
cd app && nvm use && npm run android
```

## API base URL override for physical device testing

The app's API base URL is resolved at runtime by `resolveApiBaseUrl()` in
`src/config/api.ts`.

**Fallback chain (dev):**

1. `src/config/dev-override.ts` (`DEV_API_BASE_URL_OVERRIDE`) — if set
2. Android emulator → `http://10.0.2.2:8000`
3. Android physical / iOS → `http://localhost:8000` (adb reverse path)
4. Unknown → `http://localhost:8000`

**To override for a physical device on the same WiFi** (when `adb reverse`
is unavailable):

1. Set `src/config/dev-override.ts` to your Mac's LAN IP, e.g.:
   `export const DEV_API_BASE_URL_OVERRIDE = 'http://192.168.1.21:8000';`
2. ALSO update `.env.development.local` (gitignored) to match, so future
   devs see the same value (`API_BASE_URL=http://192.168.1.21:8000`).
3. Rebuild: `npm run android`
4. Reset `dev-override.ts` to `null` BEFORE committing.

`.env.development.local` is **NOT** auto-injected into the JS bundle; it is
a developer reference only. The runtime source of truth is
`dev-override.ts`. Update the LAN IP when the Mac changes networks.

## Troubleshooting: Couldn't connect

When the app shows a network error / "Couldn't reach the API", check these three causes in order:

1. **Backend is down or bound to localhost only**
   - Fix: from `backend/`, run  
     `php artisan serve --host=0.0.0.0 --port=8000`  
   - Confirm `curl http://127.0.0.1:8000/api/health` returns OK.

2. **`adb reverse` is missing (physical Android)**
   - Fix:  
     `adb reverse tcp:8000 tcp:8000 && adb reverse tcp:8081 tcp:8081`  
   - Or use the helper: `npm run android:device` (runs both reverses, then installs).
   - Confirm with `adb reverse --list`.

3. **Mac LAN IP changed (when using `DEV_API_BASE_URL_OVERRIDE`)**
   - Fix: update `src/config/dev-override.ts` to the current Wi‑Fi IP  
     (e.g. `http://192.168.x.x:8000`), rebuild, then reset override to `null` before committing.
   - Prefer adb reverse over LAN IP when USB debugging works.

Dev logs print `[api.dev] Failed to reach {url}. Tried: …` on network failures.

## Common issues

- **Icon / label still says RodworkApp after install:** uninstall the app
  from the launcher, then reinstall via `npm run android` (Android may
  cache the previous label).
- **Network request fails (localhost unreachable):** see
  [Troubleshooting: Couldn't connect](#troubleshooting-couldnt-connect).
- **USB cable not detected as data cable:** try a different cable.
  Charge-only cables will not work for adb.

## Splash screen

M10 default is **photo** splash (`src/assets/splash/artisan-splash.jpg`, Decision 2A) via a JS overlay. Native BootSplash stays deep-blue + logo as the cold-start safety net; if the photo fails to load, the overlay falls back to blue + logo automatically.

```bash
# Skip photo overlay (blue-only)
SPLASH_MODE=blue npx react-native start
```

See `src/config/splash.ts` (`SPLASH_MODE` defaults to `'photo'`).

## Navigation (UI-Spec §3.1 / UX-D01)

```
Root (bottom tabs)
├── Discover (stack)
│   ├── DiscoverHome
│   ├── Results
│   ├── ProviderDetail
│   └── CallGate (stub)
├── Recent
└── Account
```

Tab icons are emoji placeholders (🔍 / 👤 / ⚙) — replace with a real icon set in **M10**.

## Design tokens

See [`src/theme/tokens.ts`](src/theme/tokens.ts). Brand colours (`#000066`, `#03FEFE`, `#FFFFFF`) are approved (UX-D05). Typography and some semantic/dark tokens are **provisional** pending UX audit (UX-D05). Theme is **manual light/dark only** (no system auto-detect).

## Voice search

**Committed MVP deliverable** per PO decision 23 Nov 2026. The current build is **scaffold-only** (alert → focus text field). The STT engine lands in **M10-voice** (mandatory pre-launch). No audio is captured in M8.

## Location permission

Hybrid location (Decision 1C): GPS is requested on Search when no cache exists; a pre-permission prompt (Decision 3A) runs first. Manual area always overrides GPS. Cached locations expire after **24 hours** (Decision 2B). Reverse-geocoding remains deferred (**ARCH-D07**); typed cities use the client `nigerianCities` lookup.

## Token storage

Token storage uses `react-native-keychain` (iOS Keychain + Android Keystore).
AsyncStorage is ONLY used for non-sensitive data (theme preference, last search
location). Verify no auth tokens leak into AsyncStorage in future code review.

## TODO before production

- [ ] Wire OTP/session tokens into Keychain (M9b) — package installed; storage helpers TBD
- [ ] M10-voice STT build + Nigerian-accent benchmarks (ARCH-D05)
- [ ] Reverse-geocoding (ARCH-D07)
- [ ] Real icon set (M10)
- [ ] WCAG 2.2 AA audit
- [ ] TLS / production API base URL
- [ ] OTP / login UI (M9b)

## iOS Setup — Manual Steps Required

Push notifications need a one-time Xcode capability / entitlements link
(do **not** hand-edit `project.pbxproj` for this):

1. Open `ios/RodworkApp.xcworkspace` in Xcode.
2. Select the **RodworkApp** target → **Signing & Capabilities**.
3. Add the **Push Notifications** capability if it is missing.
4. Confirm **CODE_SIGN_ENTITLEMENTS** points to
   `RodworkApp/RodworkApp.entitlements` (file already in the repo with
   `aps-environment = development`).
5. Confirm `ios/GoogleService-Info.plist` is the single Firebase iOS config
   (bundle id `com.rodworkapp`). Add it to the app target’s **Copy Bundle
   Resources** if Xcode does not already include it.
6. Production builds should use `aps-environment = production` (Xcode
   usually switches this via the Release configuration).

Until those steps are done on a Mac with a valid Apple Developer team,
iOS push will not deliver even if Android works.

## Signed Android App Bundle (Play Store)

Package id: `com.rodworkapp`. Production API: `https://api.rodworkapp.com`
(`src/config/production.ts` fallback; override with build-time `API_BASE_URL` if needed).

SDK targets (root `android/build.gradle`): `minSdkVersion=24`, `compileSdkVersion=36`, `targetSdkVersion=36`.

### Prerequisites (PO)

1. Release keystore file available on the build machine (never commit the keystore or passwords).
2. `android/keystore.properties` (gitignored) must exist with the keys expected by
   `android/app/build.gradle` release signing:
   - `storeFile` (path to the release `.keystore` / `.jks`)
   - `storePassword`
   - `keyAlias`
   - `keyPassword`
3. Confirm `google-services.json` is present for the release build (secure channel; not committed).

### Generate the signed AAB

```bash
cd app/android
./gradlew bundleRelease
```

Output (typical): `app/build/outputs/bundle/release/app-release.aab`.

Upload that AAB in Play Console. Do not share keystore passwords in chat or git.

## Tests

```bash
nvm use && npm test
```
