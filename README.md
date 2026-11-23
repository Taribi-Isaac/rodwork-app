# RodworkApp (Milestone 7 scaffold)

Bare React Native (**0.88.1**, TypeScript) customer mobile app for Rodwork.

## Requirements

- **Node.js ≥ 22.13** (RN 0.88 template requirement; Node 20 will warn)
- Xcode + CocoaPods (iOS)
- Android Studio + emulator (Android)
- Backend running at port **8000** (see `../backend`)

## Run

```bash
cd app
npm install
# iOS
cd ios && bundle install && LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 bundle exec pod install && cd ..
npm run ios
# Android
npm run android
```

## Pointing at the backend

`src/config/api.ts` sets:

| Runtime | `API_BASE_URL` |
|---------|----------------|
| Android emulator | `http://10.0.2.2:8000` |
| iOS simulator | `http://localhost:8000` |
| Physical device | Use your Mac’s LAN IP, e.g. `http://192.168.x.x:8000` |

Start the Laravel API (`php artisan serve --host=0.0.0.0 --port=8000`) so emulators can reach it.

On Discover → **Test backend** calls `GET /api/health` to verify the contract.

## Navigation (UI-Spec §3.1 / UX-D01)

```
Root (bottom tabs)
├── Discover (stack)
│   ├── DiscoverHome
│   ├── ProviderDetail
│   ├── CallGate
│   └── Handoff
├── Recent Contacts
└── Account
```

Placeholder screens only — no location, mic, voice, or discovery API yet.

## Dependencies installed

- `@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs`
- `react-native-screens`, `react-native-safe-area-context`, `react-native-gesture-handler`
- `@react-native-async-storage/async-storage` — **token storage for scaffold only**

### TODO before production

- [ ] `react-native-keychain` for session/token storage (replace AsyncStorage for secrets)
- [ ] `react-native-permissions` for location / microphone
- [ ] `react-native-geolocation-service` (or equivalent) for GPS
- [ ] Speech-to-text choice (deferred per ARCH-D05)
- [ ] TLS / production API base URL
- [ ] Offline/error UX beyond health probe

## Tests

```bash
npm test
```

## Notes

- Session bearer token is held in memory via `src/lib/api.ts` for now; AsyncStorage is available but must not store production secrets.
- Prefer API-returned labels; `src/config/labels.ts` is offline fallback only.
