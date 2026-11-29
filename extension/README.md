# Cho9chmen Identity Guard: Chrome extension

Manifest V3 · TypeScript · esbuild. How the whole product works: [written report](../docs/Cho9chmen-Written-Report.pdf), §5.

## What it does

- **Credential firewall:** the first time you focus a password, card, one-time-code or ID field on a page, typing is paused ("Cho9chmen is checking…") while the service worker asks the API. Fake page → full-screen **block screen** (Shadow DOM) before a single character gets in; the form can't be submitted and autofilled values are cleared. Unsure → amber warning. Official, trusted or ordinary site → nothing.
- **Code / card / ID guard:** in chat boxes and text fields, `src/guard/sensitive-number.ts` checks what you type or paste **on the device** and shows « Ma tab3ath 7atta code! » before you send a code, a card number or a CIN number.
- **Popup:** status, language (Darja / Français / English / العربية / browser), company code, trusted sites, API address (development).

## Two editions

| | Personnel (default) | Entreprise |
|---|---|---|
| Decision | Official brand domains, pages our team confirmed as fake, rule engine | Same, **plus** Claude's analysis of unknown credential pages (text + screenshot) |
| Sent to the API | Page address and title only | Address, title; page text and a screenshot only for unknown domains with a credential field |
| Without a company code | Works normally | **Every page is redirected to « Code entreprise requis »** until a code is entered or pushed by Chrome Enterprise policy; cho9chmen.tech stays reachable |

Build with `GUARD_EDITION=personal|enterprise` (and `GUARD_OUT_DIR` for the folder). Both zips are built on every deploy and offered at https://cho9chmen.tech/install.

## Build and load

```bash
cd extension
npm install
npm run build                 # personal edition → dist/   (GUARD_API_URL=https://… to point at another API)
GUARD_EDITION=enterprise GUARD_OUT_DIR=dist-enterprise node build.mjs   # enterprise edition
npm run typecheck
```

Chrome → `chrome://extensions` → Developer mode → **Load unpacked** → select `extension/dist`. The API must run (`./scripts/dev.sh`); the default address is `http://localhost:3000/api` (change it in the popup).

## Permissions (minimal) and why

| Permission | Why |
|---|---|
| `storage` | Settings only: language, trusted sites, company code, API address, the official-domain list. **No visited URLs, no verdict history.** |
| `host_permissions: <all_urls>` | The content script must run on any page, since a phishing page can be on any domain. It's also needed for `chrome.tabs.captureVisibleTab`, used **only** when an unknown domain shows a credential field, to let the AI see the page. |
| `declarativeNetRequest` (**enterprise edition only**) | One dynamic rule that redirects top-level pages to the extension's code page while no company code is set; removed as soon as a code is saved. Nothing is read or logged. |
| `web_accessible_resources: fonts/*` (`use_dynamic_url`) | Fonts are bundled so the block screen never loads remote fonts (a remote font request would reveal the page being visited). |

No `tabs`, `history`, `cookies`, `webRequest` or `scripting` permission. No remote code, no `eval` (CSP `script-src 'self'`).

## What leaves the browser

| Situation | Sent to our API |
|---|---|
| Official, trusted or company domain | Nothing (decided locally from the brand list) |
| Unknown page, credential field focused | `check-page`: URL, title, language |
| …and the rules don't decide | `analyze-page`: + visible text (≤ 4,000 chars), form target domain, field kinds, a JPEG screenshot of the visible tab |
| Typing in a chat | Nothing: the code/card check runs on the device |

Field **values** are never read, except inside the on-device number check, whose only output is the kind (`otp`, `card`, `national_id`) or nothing.

## Code map

```
manifest.json            MV3 manifest
build.mjs                esbuild bundle → dist/
_locales/{fr,en,ar}/     UI strings (also bundled into the scripts so the language can switch at runtime)
src/shared/darja.json    Darja (Latin) strings, same keys
src/background/          service worker: settings, brand allowlist, in-memory verdict cache, API calls, screenshot
src/content/index.ts     field detection, typing pause, verdict handling, chat code guard
src/content/ui.ts        block screen, checking bar, warning and code banners (closed Shadow DOM, textContent only)
src/guard/fields.ts      classifies fields from type / autocomplete / name / label (never the value)
src/guard/sensitive-number.ts   on-device code / card (Luhn) / CIN detector, shared with mobile and eval/
src/popup/               popup
static/                  popup.html/css, icons (docs/brand), fonts (Instrument Sans, Inter, Cairo; OFL)
test/                    end-to-end check in Chrome for Testing with a stand-in API
```

## Demo with the real API (for the video)

1. `./scripts/dev.sh` (real API on :3000).
2. `PAGES_ONLY=1 node extension/test/stand-in-servers.mjs`: serves the fictional `eval/dev` pages (DEMO badge) on :8099.
3. Start Chrome with the fake domains mapped to that server, in a separate profile:
   `chrome --user-data-dir=%TEMP%\c9-demo --host-resolver-rules="MAP * 127.0.0.1:8099, EXCLUDE localhost"`
   then load `extension/dist` and open `http://betbank-alerte.xyz/login` (blocked), `http://betbank.example/login` (untouched).
   Only the fictional pages resolve in that window; use your normal Chrome for everything else.

## Known limits

- Login forms inside iframes aren't checked yet (`all_frames: false`).
- The chat guard reads "context" from the text around the input, a heuristic that works on simple chats and may miss the incoming message on complex web apps.
- Verdicts are cached in the service worker's memory for 10 minutes and are lost when Chrome puts the worker to sleep (by design: no history on disk).
