# Cho9chmen Identity Guard (شقشمان)

**AI credential firewall that stops people in Tunisia from handing their passwords, one-time codes and card numbers to AI-cloned phishing pages, explained in Darja, French and English.**

TuniHack 12.0 · *Smart Threats, Smarter Defense* · **Track: Protection** · protected asset: **identities**
Slogan: « مع الشقشمان تحس بالامان »

## What it does

AI makes pixel-perfect clones of bank, wallet and telecom login pages in minutes, hosted on domains a few hours old. Blocklists are always late. Cho9chmen acts **at the moment of entry**, even after the user has clicked the scam link:

- **Credential firewall:** when a password, card, code or ID field is used, the page is checked: official-domain allowlist → rule engine → **Claude reads the page (screenshot + text) and names the brand it imitates** → our registry checks whether the domain really belongs to that brand. Fakes are blocked before anything is typed.
- **Code / card guard:** warns before a one-time code, a card number (Luhn check) or an ID number is sent in a chat ("Ma tab3ath 7atta code!"). Runs **only on the device**.
- **Explains every decision** with evidence (claimed brand vs. real domain, form target, rule signals) in Darja, French, English or Arabic.
- **Learns from mistakes:** users can say « C'est une erreur » on a block or warning, or report a fake page from the popup; only the domain is counted, and our team reviews it in the backoffice.
- **Private by design:** typed values never leave the device; pages are sent to the server only when an unknown domain shows a credential field; no browsing history is stored.

Live: **https://cho9chmen.tech** · API: `https://api.cho9chmen.tech/api`

How it works in detail: [`docs/HOW-IT-WORKS.md`](docs/HOW-IT-WORKS.md) · brand kit: [`docs/brand/`](docs/brand/) · evidence: [`eval/`](eval/)

## Try it (deployed)

| What | Where |
|---|---|
| Website (install page) | **https://cho9chmen.tech** |
| Platform backoffice (brand registry, guard policy, error reports) | https://cho9chmen.tech/backoffice (staff account on request) |
| Company console (login domains, policy, enrollment, alerts, mobile notices) | https://cho9chmen.tech/org (account on request) |
| API (used by the extension and the app) | https://api.cho9chmen.tech/api (health: `/api/health`) |

**Chrome extension (points at the live API), two editions** at https://cho9chmen.tech/install:
- **Personnel** (light): official brand domains, pages our team confirmed as fake, and the rule engine; only the page address and title are checked.
- **Entreprise** (full): adds the AI analysis of unknown credential pages, and **blocks all browsing until a company code is entered** (or pushed by Chrome Enterprise policy).

Unzip → `chrome://extensions` → Developer mode → **Load unpacked**. Build it yourself: `cd extension && npm install && GUARD_API_URL=https://api.cho9chmen.tech/api GUARD_EDITION=enterprise npm run build` (`GUARD_EDITION=personal` is the default).

**Android app** (`tn.cho9chmen.app`, uses the live API by default). Install the APK from the EAS link the team shares, or build one: `cd mobile && npx eas-cli build --profile preview --platform android` (details in [`mobile/README.md`](mobile/README.md)). Share any link to Cho9chmen, or paste it on the home screen.

**What you will see.** On an official site (e.g. a registered bank domain) nothing happens. On an unknown site with a password, card, code or ID field, typing pauses while the page is checked; a lookalike of a registered brand is **blocked** with its evidence, an uncertain page gets a **warning**. Typing a one-time code or card number into a chat page shows « Ma tab3ath 7atta code! ».

Our fake test pages (fictional brands, DEMO badge) are **never deployed publicly** (hackathon rule): they run only on a team laptop with `./scripts/demo.sh` for the demo video.

Every push to `main` runs CI (typechecks, builds, frozen-test-set check, chat-guard evaluation) and then deploys automatically: [`.github/workflows/`](.github/workflows/), server setup in [`scripts/deploy/README.md`](scripts/deploy/README.md).

## Repository

```
backend/     NestJS API: brand registry, rule engine, check-page / analyze-page (Claude), admin and company endpoints
frontend/    Web app: platform backoffice (/backoffice) and enterprise console (/org)
extension/   Chrome extension (Manifest V3): credential firewall, block screen, code/card guard, popup
mobile/      Android app (Expo): company members sign in and receive push alerts (fake pages imitating their company)
eval/        Frozen test set, dev set, evaluation scripts, results.md
scripts/     dev.sh (local stack), demo.sh (video), deploy/ (CI/CD to cho9chmen.tech)
docs/        How it works, brand kit
```

## Run it locally

Requirements: Node 22+, Docker, npm, bash (Git Bash on Windows).

```bash
./scripts/dev.sh --setup     # first run: env files, npm install, Docker services, seeds
./scripts/dev.sh             # API http://localhost:3000/api (Swagger /api/docs) + web http://localhost:4000
```

Extension: `chrome://extensions` → Developer mode → **Load unpacked** → `extension/dist` (rebuild with `cd extension && npm install && npm run build`).

Set `ANTHROPIC_API_KEY` in `backend/.env` for the AI layer. Without it, the guard still works on rules and turns unknown credential pages into warnings.

Evaluation (see [`eval/README.md`](eval/README.md)):

```bash
cd eval
npm run chats:dev          # code/card guard, no backend needed
npm run freeze:verify      # check the held-out test set is untouched
npm install && npx playwright install chromium
npm run eval:dev           # pages, ablation rules / ai / full (needs GUARD_EVAL_MODE_ENABLED=true in backend/.env)
```

Results: [`eval/results.md`](eval/results.md), generated by the scripts only.

## Disclosure: external models, APIs, datasets, templates and assets

| Type | Item | Use |
|---|---|---|
| Model / API | **Claude Haiku 5.5** (`claude-haiku-5-5`) via the **Anthropic API**, chosen for cost and speed; **Claude Opus 5.5** (`claude-opus-5-5`) compared on a subset | Page impersonation analysis (screenshot + text), explanations |
| SDK | Anthropic TypeScript SDK (`@anthropic-ai/sdk`) | Structured output (Zod), refusal fallback |
| Templates (pre-existing, our own) | Our NestJS backend starter and React frontend starter (design tokens from our tout-est-casa project) | Auth, users, organizations, roles, UI kit |
| Backend libraries | NestJS 11, TypeORM, PostgreSQL, Redis, nestjs-paginate, class-validator, Zod 4 | API |
| Frontend libraries | React 19, React Router 8, Vite 8, Tailwind CSS 4, shadcn/ui styles, React Query, Zustand, React Hook Form, CASL, i18next, lucide-react icons | Web app |
| Extension tooling | esbuild, TypeScript, `@types/chrome` | Build |
| Mobile libraries | Expo SDK 58, Expo Router, React Native, NativeWind, expo-notifications, React Query, Zustand, expo-secure-store | Android alerts app |
| Push API | **Expo Push Service** (`expo-server-sdk`) over **Firebase Cloud Messaging** | Company notices to enrolled employees' phones (token + company + language only) |
| Eval / test tooling | Playwright, Chrome for Testing | Page screenshots for the evaluation, extension end-to-end test |
| Fonts (SIL Open Font License) | Instrument Sans, Inter, Cairo | UI and brand |
| Data | **Synthetic only**: 6 fictional brands on `.example` domains, generated phishing pages with a visible DEMO badge, invented domains never visited, synthetic chat messages, patterned phone/ID numbers, publicly documented test card numbers (e.g. 4111 1111 1111 1111) | Test and dev sets |

No real personal data, no real victims, no testing against systems we don't own. Fake pages exist only as local test files and are never deployed.

## Team

TuniHack 12.0 team · contact through the repository owner.
