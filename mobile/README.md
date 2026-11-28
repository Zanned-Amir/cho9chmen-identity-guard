# Cho9chmen Identity Guard: Android app

**Protected browser for links received by SMS, WhatsApp or any app.** The link opens in Cho9chmen; the credential firewall and the code / card / ID guard work exactly as in the Chrome extension (same rules, same API). How the product works: [`docs/HOW-IT-WORKS.md`](../docs/HOW-IT-WORKS.md).

## What the user does

1. Taps a link in an SMS or WhatsApp → **Open with Cho9chmen**, or long-presses → **Share → Cho9chmen**. (Or pastes the link on the home screen.)
2. The page opens with the **real domain always visible** at the top (green "Official site", grey "Unknown site", red "Page blocked").
3. Tapping a password / card / code / ID field → typing pauses while Cho9chmen checks → fake page: native **block screen** with the reasons, "Go to the real site", "Continue anyway". Official sites: no pause.
4. Typing a one-time code, a card number or a CIN number into a page shows « Ma tab3ath 7atta code! ».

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
- **Settings → Service address**: on an emulator keep `http://10.0.2.2:3000/api`; on a phone use your computer's IP, e.g. `http://192.168.1.20:3000/api` (phone and computer on the same private network).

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
