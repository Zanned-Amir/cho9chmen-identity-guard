# Mobile folder structure (`mobile/`)

Routes are thin; logic lives in features.

```
mobile/
├── app/                      Expo Router routes only
│   ├── _layout.tsx           providers (React Query, safe area), fonts, session hydration, notifications bootstrap
│   ├── index.tsx             → HomeScreen (redirects to /login or /select when needed)
│   ├── login.tsx             → LoginScreen
│   └── select.tsx            → SelectOrgScreen
├── src/features/
│   ├── auth/                 API client (token refresh), session store (SecureStore), login screen
│   ├── org/                  company picker
│   ├── home/                 protection status, 7-day counts, alerts list, sign out
│   └── notifications/        channel, Expo push token register/unregister, alert wording
├── app.json / app.config.js  package tn.cho9chmen.app, expo-notifications, Firebase file when present
└── eas.json                  development / preview (APK) / production profiles
```

Rules:
- Server data goes through React Query only. The session (tokens, chosen company) is one Zustand store backed by `expo-secure-store`.
- No API key in the app; it only calls the Cho9chmen API with the member's own session.
