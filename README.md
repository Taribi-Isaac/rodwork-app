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

`src/config/api.ts`:

| Runtime | `API_BASE_URL` |
|---------|----------------|
| Android emulator | `http://10.0.2.2:8000` |
| iOS simulator | `http://localhost:8000` |
| Physical device | Mac LAN IP, e.g. `http://192.168.x.x:8000` |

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

Manual area picker is the **primary** path. GPS (“Use my current location”) is offered; reverse-geocoding is deferred (**ARCH-D07**). Typed areas use a provisional Port Harcourt centroid until geocoding exists.

## TODO before production

- [ ] `react-native-keychain` for session/token storage (replace AsyncStorage for secrets)
- [ ] M10-voice STT build + Nigerian-accent benchmarks (ARCH-D05)
- [ ] Reverse-geocoding (ARCH-D07)
- [ ] Real icon set (M10)
- [ ] WCAG 2.2 AA audit
- [ ] TLS / production API base URL
- [ ] OTP / login (M9)

## Tests

```bash
nvm use && npm test
```
