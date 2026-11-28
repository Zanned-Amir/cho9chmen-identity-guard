# Mobile folder structure (`mobile/`)

Same split as the web app: **routes are thin, logic lives in features**.

```
mobile/
├── app/                      Expo Router routes only: compose a screen from src/features, nothing else
│   ├── _layout.tsx           providers (share intent, React Query, safe area), fonts, Stack
│   ├── index.tsx             → HomeScreen
│   ├── onboarding.tsx        → OnboardingScreen (first launch, and "How it works")
│   ├── browse.tsx            → ProtectedBrowser (?url=)
│   ├── settings.tsx          → SettingsScreen
│   └── +native-intent.tsx    "Open with Cho9chmen" (http/https) and share intents → routes
├── src/
│   ├── features/
│   │   ├── browser/          protected browser, domain bar, block screen, banners, demo mapping, share handler
│   │   ├── guard/            API client (check-page / analyze-page / brands / enroll) + injected guard (generated)
│   │   ├── home/             home screen + bottom TabBar (Home / Settings)
│   │   ├── onboarding/       3-slide walkthrough
│   │   └── settings/         settings screen + Zustand store (AsyncStorage) + company code (SecureStore)
│   └── shared/               types, i18n (app copy + guard copy generated from extension/_locales), domain helpers
├── scripts/
│   ├── page-bridge.ts        runs in the WebView; imports the extension's guard rules
│   └── build-guard.mjs       bundles it → src/features/guard/injected-guard.generated.ts (+ guard strings)
├── assets/                   icons (docs/brand), Instrument Sans
└── app.json                  Android intent filters, plugins
```

Rules:
- Server data goes through React Query (`official-domains`); never copied into Zustand. One store per domain (`settings`).
- The company enrollment code lives in `expo-secure-store`; AsyncStorage holds only preferences (language, API and demo addresses).
- **The guard's rules live in `extension/src/guard/`.** Change them there, then `npm run guard` here. Never fork them into `mobile/`.
- `*.generated.ts` files are written by `npm run guard`; don't edit them by hand.

Design: layout patterns inspired by the Bookili app (Figma), in Cho9chmen's brand tokens (`tailwind.config.js` ← `docs/brand/COLORS.md`): greeting header, navy status card, round tinted quick actions, horizontal cards, chips, walkthrough with a white pill button, list rows with tinted icon squares, bottom bar with an active dot. Icons: Feather (`@expo/vector-icons`).
