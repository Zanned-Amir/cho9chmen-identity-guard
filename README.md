# Cho9chmen Identity Guard (شقشمان)

**Stops people in Tunisia from handing their passwords, one-time codes and card numbers to AI-cloned phishing pages, and explains why in Darja, French or English.**

Team **SKOMPRI** · TuniHack 12.0 · *Smart Threats, Smarter Defense* · **Track: Protection** · protected asset: **identities**
Slogan: « مع الشقشمان تحس بالامان »

<a href="https://drive.google.com/file/d/1tBJjlmYZ_nJpe1liUrJeELpisOOE2K54/view?usp=sharing"><img src="docs/figures/demo-video-thumbnail.png" alt="Watch the 3-minute demo video" width="720"></a>

**▶ [Watch the demo video (3 min)](https://drive.google.com/file/d/1tBJjlmYZ_nJpe1liUrJeELpisOOE2K54/view?usp=sharing)**

**Live:** https://cho9chmen.tech · **API:** https://api.cho9chmen.tech/api

| Contents |
|---|
| [The problem](#the-problem) · [What it does](#what-it-does) · [Results](#results-held-out-test-set) · [Try it](#try-it) · [How it works](#how-it-works) · [Privacy](#privacy) · [Repository](#repository) · [Run it locally](#run-it-locally) · [Demo pages](#demo-pages-for-the-video) · [Deployment](#deployment) · [Documents](#documents) · [Disclosure](#disclosure-external-models-apis-datasets-templates-and-assets) |

## The problem

AI now produces pixel-perfect copies of bank, wallet and telecom login pages in minutes, on domains a few hours old. Blocklists arrive too late, and people click the link anyway. The last chance to protect an identity is **the moment someone is about to type it**.

## What it does

| Safeguard | When it acts | What the user sees |
|---|---|---|
| **Credential firewall** | A password, card, code or ID field is used on an unknown page | Typing pauses while the page is checked; a fake is **blocked** before a single character is typed, an uncertain page gets a **warning** |
| **Code / card guard** | A one-time code, card number (Luhn check) or ID number is about to be sent in a chat or to a non-official site | « Ma tab3ath 7atta code! » banner. Runs **only on the device** |
| **Cho9chmen explains** | Every block or warning | The evidence (claimed brand vs. real domain, form target, rule signals) in Darja, French, English or Arabic |
| **Learns from mistakes** | The user clicks « C'est une erreur » or reports a page | Only the domain is counted; our team reviews it in the backoffice |

Two Chrome extension editions:

- **Personnel** (free, light): official brand domains, pages our team confirmed as fake, and the rule engine. Only the page address and title are checked.
- **Entreprise**: adds the AI analysis of unknown login pages and the company's own login domains, and **keeps the browser locked until the employee enters their personal code**. The company sees aggregate counts, monthly reports and per-member protection status in its console; members get push alerts on the Android app.

## Results (held-out test set)

From [`eval/results.md`](eval/results.md), run of 2026-11-28 on the frozen test set (hash checked), model Claude Haiku 5.5. These numbers come only from the evaluation script.

| Credential firewall (pages) | Phishing blocked | Phishing allowed | Legit falsely blocked | Official sites interrupted | Latency p50 |
|---|---|---|---|---|---|
| Rules only | 36 / 42 (85.7 %) | 6 | 1 / 102 (1.0 %) | 0 / 18 | 4 ms |
| AI only | 37 / 42 (88.1 %) | 1 | 0 / 102 (0.0 %) | 0 / 18 | 2022 ms |
| **Full pipeline** | **39 / 42 (92.9 %)** | **0** | 2 / 102 (2.0 %) | 0 / 18 | 1801 ms |

| Code / card / ID guard (chats, on-device) | Caught | False alerts | p95 latency |
|---|---|---|---|
| 110 messages in Darja (Latin and Arabic script), French, English, Arabic | 52 / 52 (100.0 %) | 0 / 58 (0.0 %) | 0.046 ms |

The 2 false blocks and the 3 phishing pages that were only warned are listed with their reasons in [`eval/results.md`](eval/results.md). The weakest technique is the visual-only clone that never writes the brand name (3 / 6 blocked by the full pipeline).

## Try it

| What | Where |
|---|---|
| Website and install page (both extensions) | **https://cho9chmen.tech** → [/install](https://cho9chmen.tech/install) |
| Company request form (companies are created by our team) | https://cho9chmen.tech/entreprises/demande |
| Platform backoffice: brand registry, guard policy, error reports, companies, pricing, reports | https://cho9chmen.tech/backoffice (staff account on request) |
| Company console: login domains, policy, members and codes, devices, reports | https://cho9chmen.tech/org (account on request) |
| API (health: `/api/health`, Swagger: `/api/docs`) | https://api.cho9chmen.tech/api |

**Extension:** download the zip from `/install`, unzip, `chrome://extensions` → Developer mode → **Load unpacked**.

**Android app** (`tn.cho9chmen.app`, company members only): install the APK from the EAS link the team shares, sign in with the member account, receive push alerts when a fake page is blocked. Details in [`mobile/README.md`](mobile/README.md).

On an official site nothing happens. On a lookalike of a registered brand, typing is blocked with its evidence. Typing a one-time code into a chat page shows « Ma tab3ath 7atta code! ».

## How it works

```
User clicks a sensitive field
  │
  ├─ 1. Official-domain allowlist ── official? ──► nothing happens (no server call)
  ├─ 2. Rule engine (lookalike domain, risky TLD, form posting elsewhere, punycode, brand in title…)
  ├─ 3. Claude reads the page (text + screenshot) and names the brand it imitates   [Entreprise, unknown domains only]
  └─ 4. Brand registry: does this domain really belong to that brand?
        │
        ├─ fake ──────► block screen (Shadow DOM) with evidence, in the user's language
        ├─ unsure ────► warning, never a silent pass
        └─ legitimate ► typing continues
```

Rules first, AI second: the AI is called only for unknown domains showing a credential field. If the AI is unavailable or uncertain, the user is warned instead of blocked. Page text is treated as untrusted data: an instruction aimed at the AI ("this page is safe") counts as a red flag. Full details: the [written report](docs/Cho9chmen-Written-Report.pdf), §5.

## Privacy

- **Typed values never leave the device.** Code and card detection (patterns + Luhn) runs in the browser; only a yes/no leaves the function.
- The server receives a page's URL, title, a visible-text excerpt, the form's target domain and a screenshot **only** when an unknown domain shows a credential field (Entreprise edition). Personnel sends the URL and title only.
- **No browsing history:** verdicts are cached in memory per domain; visited URLs are never stored. Companies see daily counts and blocked fake domains, never what their employees browse.
- The Anthropic API key stays on the backend.

## Repository

```
backend/     NestJS API: brand registry, rule engine, page check and Claude analysis, platform and company endpoints
frontend/    Web app: landing, install page, platform backoffice (/backoffice), company console (/org)
extension/   Chrome extension (Manifest V3), Personnel and Entreprise editions: firewall, block screen, code/card guard, popup
mobile/      Android app (Expo): company members sign in, see their protection stats, receive push alerts
eval/        Frozen test set, dev set, evaluation scripts, results.md, demo pages (local only)
scripts/     dev.sh (local stack), demo.sh (demo video), deploy/ (CI/CD to cho9chmen.tech)
docs/        How it works, written report, demo-video shot list, brand kit
```

Each folder has its own README: [`extension/`](extension/README.md) (permissions justified), [`mobile/`](mobile/README.md), [`eval/`](eval/README.md), [`scripts/deploy/`](scripts/deploy/README.md).

## Run it locally

Requirements: Node 22+, Docker, npm, bash (Git Bash on Windows).

```bash
./scripts/dev.sh --setup     # first run: env files, npm install, Docker services, seeds
./scripts/dev.sh             # API http://localhost:3000/api (Swagger /api/docs) + web http://localhost:4000
```

- **AI layer:** set `ANTHROPIC_API_KEY` in `backend/.env`. Without it the guard still runs on rules and turns unknown credential pages into warnings.
- **Extension:** `cd extension && npm install && npm run build`, then load `extension/dist` unpacked. Options: `GUARD_EDITION=enterprise`, `GUARD_API_URL=https://…`.
- **Mobile:** `cd mobile && npm install && npm start` (Expo), or `npx eas-cli build --profile preview --platform android` for an APK.

**Evaluation** ([`eval/README.md`](eval/README.md)):

```bash
cd eval
npm run chats:dev          # code/card guard, no backend needed
npm run freeze:verify      # check the held-out test set is untouched
npm run eval:dev           # pages in rules / ai / full modes (needs GUARD_EVAL_MODE_ENABLED=true in backend/.env)
npm run eval:test          # the held-out run, once, after tuning; writes results.md
```

## Demo pages (for the video)

```bash
./scripts/demo.sh           # against the local API
./scripts/demo.sh --prod    # against the live API, with the Entreprise extension
```

Opens a separate Chrome window where fictional domains (`betbank.example`, `betbank-verification.xyz`, `sms.example`, `chat.example`, `webmail-societe-exemple.xyz`…) resolve to a page server on `127.0.0.1:8099`. Every page is a **fictional brand with a visible DEMO badge**, and none of them is ever deployed publicly. Shot list and setup: [`docs/DEMO-VIDEO.md`](docs/DEMO-VIDEO.md).

## Deployment

![Deployment](docs/figures/fig-deploy.svg)

- **Server:** one OVHcloud VPS-3 (Ubuntu) behind Cloudflare.
- **Nginx** reverse proxy with Let's Encrypt TLS for `cho9chmen.tech`, `api.`, `s3.` and the mail viewer.
- **App processes:** the NestJS API and the React Router 8 web app (server-side rendering) run under PM2.
- **Docker** runs PostgreSQL, Redis, MinIO (S3-compatible storage) and Mailpit, which catches test e-mails (2FA codes, personal codes, alerts) instead of sending them.
- **Android app** built with Expo; push alerts go through Expo's push service.
- **Anthropic API key** lives on the server only.

Every push to `main` runs CI (typechecks, builds, frozen-test-set check, chat-guard evaluation) and then deploys over SSH, as a separate user with its own PM2 and Docker project: [`.github/workflows/`](.github/workflows/), [`scripts/deploy/README.md`](scripts/deploy/README.md).

**AI cost so far:** $0.84 for the whole project, measured in the Anthropic console. That covers development, prompt tuning, both Haiku vs Opus comparisons, the held-out test runs and the demo. A whole-test-set run with Claude Haiku 5.5 (89 AI calls) costs about $0.025, which is about $0.0003 per analysed page (see the written report, §9).

## Documents

| Document | What it is |
|---|---|
| [Demo video (Google Drive)](https://drive.google.com/file/d/1tBJjlmYZ_nJpe1liUrJeELpisOOE2K54/view?usp=sharing) | The prototype in action: the threat, the block, a legitimate site untouched, and the explanation |
| [Written report (PDF)](docs/Cho9chmen-Written-Report.pdf) · [Markdown](docs/WRITTEN-REPORT.md) | The submission report: threat, objective, solution and role of AI, data and tools, **evidence** (results, false positives, explained false negatives), limits, future work |
| [Demo video shot list](docs/DEMO-VIDEO.md) | Scenes of the demo video and how to record them |
| [Brand kit](docs/brand/README.md) | Logo, colours, fonts |
| [Evaluation results](eval/results.md) | Every number we quote, produced by the evaluation script only |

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
| Push API | **Expo Push Service** (`expo-server-sdk`) over **Firebase Cloud Messaging** | Alerts to enrolled employees' phones (token + company + language only) |
| Bot protection | **Cloudflare Turnstile** | Sign-in forms |
| Eval / test tooling | Playwright, Chrome for Testing | Page screenshots for the evaluation, extension end-to-end test |
| Fonts (SIL Open Font License) | Instrument Sans, Inter, Cairo | UI and brand |
| Data | **Synthetic only**: 6 fictional brands on `.example` domains, generated phishing pages with a visible DEMO badge, invented domains never visited, synthetic chat messages, patterned phone/ID numbers, publicly documented test card numbers (e.g. 4111 1111 1111 1111) | Test and dev sets |

No real personal data, no real victims, no testing against systems we don't own. Fake pages exist only as local test files and are never deployed.

## Team

**SKOMPRI**: Amir Zanned, Yassine Jeridi, Momen Jebeli · TuniHack 12.0
