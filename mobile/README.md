# Cho9chmen Identity Guard: Android app

**Protected browser for links received by SMS, WhatsApp or any app.** The link opens in Cho9chmen; the credential firewall and the code / card / ID guard work exactly as in the Chrome extension (same rules, same API). How the product works: [`docs/HOW-IT-WORKS.md`](../docs/HOW-IT-WORKS.md).

## What the user does

1. Taps a link in an SMS or WhatsApp → **Open with Cho9chmen**, or long-presses → **Share → Cho9chmen**. (Or pastes the link on the home screen.)
2. The page opens with the **real domain always visible** at the top (green "Official site", grey "Unknown site", red "Page blocked").
3. Tapping a password / card / code / ID field → typing pauses while Cho9chmen checks → fake page: native **block screen** with the reasons, "Go to the real site", "Continue anyway". Official sites: no pause.
4. Typing a one-time code, a card number or a CIN number into a page shows « Ma tab3ath 7atta code! ».
5. The home screen shows this week's blocked pages and warnings (counted on the phone), and an amber notice when the service can't be reached.

## Notifications

- **Protection alerts (on the phone only):** if the user leaves the app while a page is being checked and it turns out fake, a local notification says so (« Rod belek! Fausse page bloquée »). A Sunday 18:00 summary gives the week's counts. Nothing is sent anywhere; the phone keeps counts only (no addresses).
- **Company notices (push):** after joining a company (Settings → Company code), the phone registers its Expo push token with the API (`POST /security/shield/push-device`: token + company code + language only). The company console (`/org/protection` → Notifications mobiles) shows a count and sends a test; employees are told automatically when the company switches between block and warn.
- Both can be turned off in Settings → Notifications. Leaving the company removes the token from the server.

Push needs a **development build** (not Expo Go), the package `tn.cho9chmen.app`, and once per team:

1. `npx eas-cli init` (adds `extra.eas.projectId` to the app config);
2. `mobile/google-services.json` from the Firebase project (kept out of git, picked up by `app.config.js`);
3. expo.dev → project → Credentials → Android → upload the Firebase **service-account key** (FCM V1). That key never goes in the repo.

## What it can't do (honest limits)

- **It doesn't read WhatsApp or SMS.** A code typed directly in WhatsApp is out of reach; protecting it would need an Android keyboard or accessibility service (native code, Google Play policy review, and the app would see everything typed). Future work: a notification-listener reminder when a bank code arrives.
- **Text only:** the page text goes to the AI, no screenshot (WebView capture is unreliable). Clones that never write the brand name may get a **warning** on mobile where the extension would block.
- Verdicts are kept in memory for the session; the WebView runs in incognito mode (no cookies or history kept).

## Run it

Needs Node 22+, Android Studio (emulator) or an Android phone, and the API running (`./scripts/dev.sh` at the repo root).

```bash
cd mobile
npm install
npm start                 # builds the shared guard, then Expo. Press "a" for the emulator, or scan the QR code with Expo Go
```

- **Expo Go** (phone): home, protected browser, block screen, code guard all work. "Open with" and "Share" don't (they need native code).
- **Development build** (everything incl. Open with / Share): `npm run android` (Android Studio + USB debugging), or `npx eas-cli build --profile development --platform android`.
- **Settings → Service address**: defaults to the live service `https://api.cho9chmen.tech/api`. For a local backend: `http://10.0.2.2:3000/api` on an emulator, or your computer's IP on a phone, e.g. `http://192.168.1.20:3000/api` (same private network).

## Install on a phone (APK, live service)

Expo Go can't do "Open with", "Share" or push, so testers install a real build. One-time setup (an Expo account):

```bash
cd mobile
npx eas-cli login
npx eas-cli init                      # links the project, adds extra.eas.projectId to app.json (commit it)
npx eas-cli env:create --scope project --environment preview --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret
npx eas-cli build --profile preview --platform android
```

The build ends with a download link and a QR code: open it on the phone and install the APK (allow "install unknown apps" for the browser). The app talks to `https://api.cho9chmen.tech/api` out of the box. For company push, also upload the Firebase service-account key once on expo.dev (see Notifications above).

## Demo on a phone (video)

The phone can't resolve the fictional domains, so the app has a dev-only **demo server** setting:

1. On the laptop: `DEMO_LAN=1 node eval/demo/serve.mjs` (serves the fictional pages to your private network: use a **phone hotspot**, not venue Wi-Fi).
2. In the app → Settings → Demo server: `http://<laptop IP>:8099`, Service address: `http://<laptop IP>:3000/api`, language Darja.
3. Send yourself an SMS with `http://betbank-verification.xyz/login` (a fictional address that leads nowhere outside the demo), tap it → Open with Cho9chmen → blocked. Also try `http://betbank.example/` (untouched) and `http://chat.example/` (code guard).
4. Record the phone screen with `scrcpy --record demo.mp4`.

## Commands

| Command | What |
|---|---|
| `npm start` | Guard bundle + Expo dev server |
| `npm run android` | Guard bundle + native Android build (dev client, Open with / Share) |
| `npm run guard` | Rebuild the injected guard and strings from `extension/` |
| `npm run typecheck` | Guard bundle + `tsc --noEmit` |
| `npm run doctor` | Expo dependency check |

Folder rules: [`folder-structure.md`](folder-structure.md).
