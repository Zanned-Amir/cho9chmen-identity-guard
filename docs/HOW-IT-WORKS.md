# How Cho9chmen Identity Guard works (team guide)

What each part does, the stack, how a decision is made, where the code lives, how to run it and what to say if the jury asks. The written report (`docs/WRITTEN-REPORT.md`) has the evidence; this guide has the inside.

> **In one sentence:** when someone is about to type a password, a one-time code, a card number or an ID number, Cho9chmen checks whether the page is the real site, blocks the copies **before anything is typed**, and explains why in Darja, French, English or Arabic.

Track: **Protection** · asset: **identities**. We don't scan messages, publish threat feeds, audit accounts or handle incidents: those belong to other tracks.

---

## 1. The stack

| Layer | Technology | Why |
|---|---|---|
| **Chrome extension** | Manifest V3, TypeScript, esbuild; content scripts + service worker; Shadow DOM for the block screen | Runs where the user types; MV3 is the current Chrome standard; Shadow DOM so the page can't hide our screen |
| **Backend API** | NestJS 11, TypeORM 0.3, PostgreSQL, Redis + BullMQ (e-mail queue), `@nestjs/schedule` (weekly code rotation), `nestjs-paginate`, Biome | One place for rules, registry, AI calls, company settings; built on our own backend starter |
| **AI** | Anthropic TypeScript SDK, **Claude Haiku 5.5** (`claude-haiku-5-5`); Opus 5.5 selectable and compared | Reads the page (screenshot + text) and names the brand it claims to be. Called **only from the backend** |
| **Web app** | React 19, React Router 8 (framework mode), Vite 8, Tailwind CSS 4, React Query 5, Zustand 5, React Hook Form + Zod 4, i18next, CASL | Landing, install page, our backoffice and the company console |
| **Android app** | Expo 58, Expo Router, React Native 0.88, NativeWind 4, React Query, `expo-secure-store`, `expo-notifications` | Company members: personal code and their own alerts |
| **Push** | Expo push service (`expo-server-sdk` on the backend) | Sends alerts to members' phones |
| **E-mail** | BullMQ queue + Handlebars templates; Mailpit in development | Personal codes, weekly new code, security-team alerts |
| **Bot protection** | Cloudflare Turnstile on the web sign-in pages | Stops scripted login attempts |
| **Infra** | Docker Compose (Postgres, Redis, Mailpit, MinIO); GitHub Actions CI + deploy over SSH to our server | https://cho9chmen.tech, API https://api.cho9chmen.tech |
| **Evaluation** | Node scripts, Playwright + Chrome for Testing, Python page generators | Frozen test set, dev set, ablation, `eval/results.md` |

Every external model, API, dataset, font and template is listed in `README.md` → Disclosure. Add to it whenever you add one.

---

## 2. The pieces

```mermaid
flowchart LR
  EXT["Chrome extension"] -->|"URL, title (+ text, screenshot: Entreprise, unknown pages only)"| API["Backend API"]
  API -->|verdict| EXT
  API -->|"unknown credential pages only"| AI["Claude Haiku 5.5"]
  WEB["Web consoles"] --> API
  API -->|"push: personal code, own alerts"| MOB["Android app"]
```

| Part | Folder | Who uses it |
|---|---|---|
| Chrome extension (credential firewall, code/card guard, block screen) | `extension/` | Everyone: *Personnel* (free) and *Entreprise* (companies) |
| Backend API | `backend/` | Extension, web app, Android app, evaluation |
| Web app: landing, `/install`, `/backoffice` (our team), `/org` (company admins) | `frontend/` | Public, our team, companies |
| Android app | `mobile/` | Company members |
| Evaluation: test pages, chats, scripts, results | `eval/` | The jury (evidence) |
| Deploy scripts | `scripts/` | Us |

---

## 3. The extension, step by step

**Two editions from the same code** (`GUARD_EDITION` at build time; both downloadable at `/install`):

| | *Personnel* (free) | *Entreprise* (companies) |
|---|---|---|
| Checks | Allowlist, verified blocklist, rules | Same + **Claude page analysis** + company policy and login pages |
| Sends | Page address and title only | + visible-text excerpt, form target, screenshot, **only for unknown domains with a credential field** |
| Start | Works at once | Browsing is paused until the member types **their personal code** |

**What happens on a page:**

1. **Content script** (`src/content/`, `src/guard/fields.ts`) finds sensitive fields from their **type and attributes** (`type=password`, `autocomplete=cc-number / one-time-code`, card/OTP/ID-looking names). It never reads a field's value.
2. On first focus, typing is paused and an amber bar says Cho9chmen is checking.
3. **Service worker** (`src/background/`) calls `check-page`. On *Entreprise*, if the domain is unknown and the rules don't decide, it captures the visible tab and calls `analyze-page`. It keeps the official-domain list and an in-memory verdict cache.
4. **Verdict:**
   - *allow*: typing resumes, nothing shown;
   - *warn*: amber banner, the user can continue;
   - *block*: full-screen block screen in a **Shadow DOM** (navy backdrop, white card, red header, evidence, "Go to the real site", "Continue anyway" only if allowed, « C'est une erreur ? »).
5. **Popup** (`src/popup/`): status, « Signaler cette page comme fausse » (sends the domain only), language, trusted sites, personal code (*Entreprise*).
6. **Gate page** (`src/gate/`, *Entreprise* only): shown until the member enters their personal code.
7. **Strings** come from `_locales/` (fr, en, ar) plus a Darja set (`src/shared/darja.json`). Fonts are bundled, so no request leaks browsing to a font server.

Permissions: `storage` + host access, each justified in `extension/README.md`. No remote code, no `eval`.

---

## 4. How a page decision is made

```mermaid
flowchart TD
  A["Sensitive field focused"] --> B{"1. Official domain?<br/>(brand registry, company login pages)"}
  B -- yes --> ALLOW1["Allow, silent, no AI"]
  B -- no --> BL{"Verified blocklist?"}
  BL -- yes --> BLOCK0["Block: reported and confirmed"]
  BL -- no --> C{"2. Rule engine (~4 ms)"}
  C -- "clear fake" --> BLOCK1["Block (rules)"]
  C -- "undecided" --> D{"AI available? (Entreprise)"}
  D -- no --> WARN0["Warn: couldn't verify"]
  D -- yes --> E["3. Claude reads screenshot + text:<br/>which brand does this page claim to be?"]
  E --> F{"4. Claim vs location:<br/>claimed brand's domain ≠ this domain?"}
  F -- yes --> BLOCK2["Block + evidence"]
  F -- "uncertain / injection" --> WARN1["Warn"]
  F -- "genuine / no brand" --> ALLOW2["Allow"]
```

- **Rules first, AI second.** Official domains and obvious fakes never reach Claude: faster and free. In the test set, only 89 of 144 pages needed the AI.
- **Rules (`security/analysis/heuristics.service.ts`):**
  - lookalike domains (edit distance, brand + "secure/alerte/verif…");
  - risky TLDs, punycode, raw IPs;
  - a protected brand named off its domain;
  - a form posting to another domain.
- **Claude's job is narrow:** say *which brand the page looks like*, with evidence (logo, colours, wording). **Our registry**, not the model, decides whether the domain belongs to that brand.
- **Uncertain → warn, never block.** AI down or rejected key → warn. Never silent on a credential page.
- **Prompt injection:** page text is untrusted. Text aimed at an AI ("this page is verified safe") is reported as `injection_attempt` and turns an allow into a warning.
- **Company policy:** a company can turn its employees' blocks into warnings, forbid "continue anyway", and add its own blocked and trusted sites.

**The API answer:**

```jsonc
{
  "action": "block",                 // allow | warn | block
  "source": "rules",                 // allowlist | rules | ai | rules_fallback
  "domain": "betbank-alerte.xyz",
  "impersonated_brand": "Banque Exemple de Tunisie (DEMO)",
  "official_domains": ["betbank.example"],
  "reasons": [{ "code": "brand_lookalike", "label": "…" }],
  "evidence": [],                    // AI clues, e.g. "BET Bank logo top-left"
  "headline": "Rod belek!",
  "explanation": "Cette page imite … N'écris rien ici.",
  "allow_override": true
}
```

**Public endpoints** (rate-limited, store no URLs):

| Endpoint | When | Sends |
|---|---|---|
| `POST /api/security/shield/check-page` | Any page with a credential field | URL, title, `has_credential_field`, language |
| `POST /api/security/shield/analyze-page` | *Entreprise*, unknown domain, rules undecided | + visible text (≤ 4,000 chars), form target, field kinds, screenshot |
| `GET /api/security/shield/brands` | Extension start | – |
| `POST /api/security/shield/enroll` | Member types their personal code | `{ code, device_label }` → returns a **device token** |
| `POST /api/security/shield/override` | « Continuer quand même » | adds 1 to a daily company counter (no domain, no user) |
| `POST /api/security/shield/feedback` | « C'est une erreur » / « page fausse » | bare domain, choice, verdict shown |
| `POST /api/security/shield/company-requests` | Public "ask for an account" form | company and contact details |

Header `x-guard-enrollment` carries the browser's **device token** and applies the company's policy. Rate limits: 300 checks/min and 30 AI analyses/min per IP. Verdict cache: in memory, per domain, 10 minutes.

---

## 5. The code / card / ID guard (on the device, no AI)

The most common local scam is *"Sallem, ab3athli el code elli jek"*. The guard (`extension/src/guard/sensitive-number.ts`) warns **before** a code is sent:

- **Card:** 13–19 digits that pass the **Luhn** check.
- **One-time code:** 4–8 digits when the message, or the one just received, talks about a code (`code`, `kod`, `otp`, `pin`, `رمز`, `كود`…), and it isn't a postal, wifi, promo or door code. A bare 6-digit number pasted alone also counts.
- **ID (CIN):** 8 digits when the conversation mentions the ID card (`cin`, `carte d'identité`, `بطاقة التعريف`).
- **Ignored:** phone numbers, prices, dates, times, decimals, numbers glued to letters, labelled numbers (order, tracking…). Arabic-Indic digits are read as normal digits.

`detectSensitiveNumber({ typed, context })` returns `'otp' | 'card' | 'national_id' | null`. **The number never leaves the function.** The extension then shows « Ma tab3ath 7atta code! ».

---

## 6. Companies

### 6.1 Their own login pages

In `/org/protection` a company declares its webmail, VPN or ERP login domains. Copies of them are blocked for its staff at once. The domains join the **shared** registry only after our team approves them (`/backoffice/shield/companies`), so nobody can make a fake domain "official" by declaring it.

The company also sets:

- block or warn mode;
- whether "continue anyway" is allowed;
- its own **blocked and trusted sites**;
- the default language;
- optionally, **its own Anthropic key** (stored AES-256-GCM encrypted, shown as `sk-ant-…abcd`; falls back to ours if rejected).

### 6.2 Personal codes and devices (no shared code)

1. Each active member has a **personal code** (`shield_member_codes`). It is sent by e-mail (« Envoyer son code », « Envoyer à chacun son code ») and shown in the Android app.
2. Every hour a job finds codes older than **7 days**, generates new ones and e-mails them.
3. The member types the code in the *Entreprise* extension. `POST /enroll` checks the member's **device limit** (set by the admin, 1–20, default 2; *409* when reached), creates a row in `shield_member_devices` and returns a random **device token**. Only its SHA-256 hash is stored.
4. The extension sends that token on every check, so it keeps working after the code changes.
5. `/org/devices` lists every connected browser:
   - shows: browser label ("Chrome · Windows"), member, devices used / limit, connected on, last active (updated at most every 10 min);
   - actions: allow one more or one fewer device, resend or regenerate the code, disconnect the browser.
6. **Never shown:** sites visited, URLs, per-user verdicts, who clicked "continue anyway".

Files: `guard-member-code.service.ts`, `device-tokens.store.ts`, `entities/guard-member-code.entity.ts`, `entities/guard-device.entity.ts`. Front: `pages/org/OrgDevicesPage.tsx`, `features/org/components/MemberCodePanel.tsx`.

### 6.3 Who gets notified

| Event | Who | Channel | Content |
|---|---|---|---|
| A member's own browser stops a fake page | **That member only** | Their phone push + app feed (`guard.member_protected`) | Fake domain, imitated brand, block or warn. Max once per fake domain per hour |
| A page imitating the company's login pages is stopped (by anyone) | **Security team**: owners and admins | Console bell, phone, alert e-mail, Slack/Teams webhook (`guard.company_imitation`) | Fake domain, imitated company domain, detection count, **never who** |
| The company switches block ↔ warn, or sends a test | All members | Phone push (`guard.company_notice`) | The new mode |
| A new code every week | The member | E-mail | The code |
| Our team: domains to approve, fake reports, account requests | Platform staff | Backoffice bell | Company, domains, counts |

Throttle for security-team alerts: one per fake domain per company per hour, with detections summed into the next alert.

### 6.4 Pricing (`/backoffice/shield/pricing`, public estimator on the landing)

- Paid from **50 employees**, then in steps of 10.
- Per employee per month, excluding VAT: 6 DT (50–199), 5.5 DT (200–499), 5 DT (500–999), 4.5 DT (1,000+), on quote above 2,000.
- Discounts: −17 % annual, −10 % own AI key, −30 % schools, NGOs and public sector. 30-day trial.
- All editable by our team.

---

## 7. Web app routes (`frontend/`)

| URL | Who | What |
|---|---|---|
| `/` | Public | Landing: the threat, how it works, two extensions, pricing estimator |
| `/install` | Public | Download *Personnel* or *Entreprise* |
| `/entreprises/demande` | Public | A company asks for an account |
| `/backoffice/shield/brands` | Our team | **Brand registry**: names, keywords, official domains |
| `/backoffice/shield/policy` | Our team | Thresholds, AI on/off, model, "continue anyway" |
| `/backoffice/shield/feedback` | Our team | User reports per domain; **confirm a fake** → verified blocklist (never published), or unblock |
| `/backoffice/shield/companies` | Our team | Companies and their login domains to approve |
| `/backoffice/shield/company-requests` | Our team | Account requests → create the company (the contact becomes owner) |
| `/backoffice/shield/pricing` | Our team | Company pricing + preview |
| `/org/overview` | Company admin | Setup checklist, fake domains imitating the company (address + count), protection counts |
| `/org/protection` | Company admin | Login pages, mode, blocked / trusted sites, alerts, own AI key, mobile notices |
| `/org/enrollment` | Company admin | How members connect with their personal code |
| `/org/members` | Company admin | Invite, suspend, remove; per-member code, device limit, devices |
| `/org/devices` | Company admin | All connected browsers and their actions |
| `/org/notifications` | Company admin | Notification center |

Both consoles have a **Ctrl+K search** and a **notification bell**. Sign-in uses Turnstile; the backoffice adds a 2FA code by e-mail.

---

## 8. Android app (`mobile/`)

- The member signs in with their console account; tokens are kept in `expo-secure-store` only.
- Home screen: **their personal code** (devices used / limit, date of the next code), the company's login pages, company-wide counts (if they have rights), and their alerts.
- Push token registered per signed-in user (`POST /notifications/devices`).
- **It doesn't filter pages on the phone.** Protecting typing on Android would need a custom keyboard or an accessibility service; we chose not to build that.

---

## 9. Backend map (`backend/src/modules/security/`)

| File | Role |
|---|---|
| `shield/shield.controller.ts` | Public, platform admin (`/admin`) and company (`/organization`) endpoints |
| `shield/shield.service.ts` | Decision pipeline, cache, rate limits, ablation modes, member and company alerts |
| `shield/page-analyzer.service.ts` | Claude call: prompt + Zod schema, refusal fallback, 15 s timeout |
| `shield/guard-config.service.ts` | Brand registry, guard policy, company settings, device-token lookup |
| `shield/guard-member-code.service.ts` | Personal codes, weekly rotation, device limits, enroll / revoke |
| `shield/guard-alert.service.ts` | Security-team alerts (e-mail, webhook), hourly throttle |
| `shield/guard-notifier.service.ts` | Bell and push notifications, routed as in §6.3 |
| `shield/guard-stats.service.ts` | Daily counters (no URLs, no users) |
| `shield/guard-feedback.service.ts` | Report counters per domain + choice; confirmed fakes |
| `shield/guard-pricing.service.ts` | Pricing model |
| `analysis/heuristics.service.ts` | Rule engine + default brand list (Tunisian brands for the allowlist, 6 fictional DEMO brands) |

**Environment (`backend/.env`):**

| Variable | Meaning |
|---|---|
| `ANTHROPIC_API_KEY` | For the AI step. Missing or invalid → unknown credential pages get a warning |
| `GUARD_KEY_SECRET` | Encrypts companies' AI keys and webhooks (AES-256-GCM). Required in production |
| `GUARD_EVAL_MODE_ENABLED` | `true` only on a machine running `eval/`; never in production |
| `FRONTEND_URL` | `http://localhost:4000` in dev (CORS, links in e-mails) |

---

## 10. Privacy promise

| ✅ We do | ❌ We never |
|---|---|
| Read field **types / attributes** | Read, log or send what the user **types** |
| Send URL + title; text and screenshot **only** for unknown domains with a credential field (*Entreprise*) | Send anything for ordinary pages without credential fields |
| Cache verdicts in memory per domain (10 min) | Store visited URLs or any browsing history |
| Show companies **counts** and **device status** | Show who visited what, or who clicked "continue anyway" |
| Alert a member about **their own** blocked page | Tell the company which employee hit a fake page |
| Keep API keys on the backend | Put a key in the extension, web app or mobile app |

---

## 11. Evidence (`eval/`)

- **Frozen test set** `eval/test/` (SHA-256 checked on every run): 144 pages (42 phishing over 7 techniques × 6 fictional brands, 102 legitimate including 12 hard cases) and 110 chat messages in 5 language variants. Never tune on it.
- **Dev set** `eval/dev/`: the only place to tune rules, prompts and thresholds.
- **Ablation:** rules only / AI only / full pipeline. Numbers go to `eval/results.md`, written only by the script.

**Headline results (test, full pipeline, Haiku 5.5):**

| Measure | Result |
|---|---|
| Phishing pages blocked | 39 / 42 (the other 3 warned, **0 let through**) |
| Legitimate pages blocked | 2 / 102 |
| Official sites interrupted | 0 / 18 |
| Latency p90 | 2,248 ms |
| Chats | 52 / 52 caught, 0 / 58 false alerts |

**Quote only these numbers, from `eval/results.md`.**

Commands: `cd eval && npm run chats:dev` (no backend needed), `npm run eval:dev` (needs `ANTHROPIC_API_KEY` and `GUARD_EVAL_MODE_ENABLED=true`). Details: `eval/README.md`.

---

## 12. Run it

```bash
./scripts/dev.sh --setup   # first time: env files, npm install, Docker, seeds
./scripts/dev.sh           # Postgres/Redis/Mailpit/MinIO + API :3000 + web :4000
```

| What | Where |
|---|---|
| API + Swagger | http://localhost:3000/api · /api/docs |
| Web app | http://localhost:4000 (`/backoffice`, `/org`) |
| E-mails, 2FA codes, personal codes | Mailpit http://localhost:8025 |
| Extension | `chrome://extensions` → Developer mode → Load unpacked → `extension/dist` (*Personnel*) or `extension/dist-enterprise` |
| Build the extension | `cd extension && npm install && npm run build` (`GUARD_EDITION=enterprise GUARD_OUT_DIR=dist-enterprise` for the company edition) |

**Quick test:** `POST /api/security/shield/check-page` with `{"url":"https://betbank-alerte.xyz/login","title":"BET Bank - Connexion","has_credential_field":true}` → `block`. With `https://betbank.example/login` → `allow`.

**Production.** A push to `main` runs CI (typechecks, builds, frozen-test-set check, chat-guard run), then deploys over SSH. The server's `scripts/deploy/gh-deploy` fetches and **resets to `origin/main`**, so a rewritten history still deploys. Swagger is off in production, the eval header is refused, and the fake demo pages are never deployed. Details: `scripts/deploy/README.md`.

---

## 13. If the jury asks

| Question | Short answer |
|---|---|
| "Google Safe Browsing / Microsoft already do this." | They use lists, and an AI clone on a 2-hour-old domain isn't on any list yet. We judge the page itself at the moment of typing, and our registry checks the claim. Rules alone (≈ a list) let 6 of 42 through; our pipeline let 0 through. |
| "Why not let the AI decide alone?" | The AI alone let a typosquat through. The AI says what the page *claims*; our registry says if that's *true*. |
| "Can the company spy on employees?" | No. The console shows counts and device status. The employee's own alert goes only to them; the security team sees the attacker's domain, never the name. |
| "Where does it fail?" | Visual-only clones without a recognisable logo get a warning, not a block (3 of 42). *Personnel* has no AI step. Iframes and phones aren't covered. |
| "Is the 100 % on chats real?" | Measured on a frozen set, but written by the same person as the detector, so likely optimistic. We say so in the report. |
| "What data leaves the device?" | Never what you type. URL and title; text and a screenshot only for unknown pages with a password field, in the *Entreprise* edition. |

---

## 14. Rules that can get us disqualified

1. **Fictional brands only** on fake pages (`betbank.example`…), visible **DEMO** badge, never deployed publicly.
2. **No real personal data** anywhere (use public test cards and patterned numbers).
3. **Never test against systems we don't own.** Real sites may only be browsed normally.
4. **Every number** in the report, slides and video comes from `eval/results.md`.
5. **Disclose** every model, API, dataset, template and font in `README.md`.
6. Pitch and video in **French or English** only (Darja only inside the product).

## Glossary

| Term | Meaning |
|---|---|
| Allowlist | Official domains of protected brands and company login pages; the guard stays silent there |
| Claim vs. location | The brand a page *claims* (Claude) vs. where it *is* (registry) |
| Ablation | Running rules only / AI only / full pipeline to show what each layer adds |
| Visual-only clone | A fake page that copies a brand's look without writing its name |
| Personal code | One code per member, sent by e-mail and in the app, renewed weekly, connects up to *N* browsers |
| Device token | Secret given to each connected browser; only its hash is stored |
| Verified blocklist | Domains reported by users and confirmed by our team; blocked for everyone, never published |
| DEMO brand | One of our six fictional brands used in tests and the video |
