# Cho9chmen: Android alerts app

**For company members.** Sign in with the same account as the company console (cho9chmen.tech/org), pick the company, and receive a **push notification** when a fake page imitating your company's login pages is blocked or triggers a warning. The end-user protection itself is the Chrome extension.

## What the member sees

1. **Sign in** (e-mail + password of the company account; companies are created by our team in the backoffice).
2. **Choose the company** (opened directly if there is only one).
3. **Home:** protection status (block or warn, protected login pages), the last 7 days' counts (pages checked, blocked, warnings), and the alerts list (pull to refresh).
4. **Push:** « Fausse page bloquée » / « Page suspecte signalée » with the fake address and the imitated page; « Protection mise à jour » when the company switches between block and warn; a test sent from the console (`/org/protection` → Alertes → Notifications mobiles).
5. **Sign out** removes this phone's push token from the server.

Alerts carry the fake address and a detection count only, never who opened the page. Tokens are kept in `expo-secure-store`.

## Run it

```bash
cd mobile
npm install
npm start                 # Expo dev server (Expo Go can sign in, but can't receive push)
```

The app uses the live API `https://api.cho9chmen.tech/api`. For a local backend: `EXPO_PUBLIC_API_URL=http://<computer IP>:3000/api npm start`.

## Install on a phone (APK)

Push needs a real build. The project is linked to EAS (`extra.eas.projectId` in `app.json`).

```bash
npx eas-cli build --profile preview --platform android   # standalone APK, link + QR code at the end
```

One-time, for Android push delivery: expo.dev → project → Credentials → Android → **FCM V1** → upload the Firebase service-account key (kept out of git). `google-services.json` is an EAS secret file variable (`GOOGLE_SERVICES_JSON`) and, locally, a git-ignored file picked up by `app.config.js`.

## Commands

| Command | What |
|---|---|
| `npm start` | Expo dev server |
| `npm run android` | Native Android build on a connected device / emulator |
| `npm run typecheck` | TypeScript |
| `npx eas-cli build --profile preview --platform android` | Installable APK |
