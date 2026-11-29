# How Cho9chmen Identity Guard works

A guide for the team: what each part does, how a decision is made, where the code lives, how to run it, and what's left. Read this first, then `docs/brand/` (design) and `eval/README.md` (evidence).

> **One sentence:** when someone is about to type a password, a one-time code, a card number or an ID number, Cho9chmen checks whether the page (or the chat) is safe, blocks the fake ones *before* anything is typed, and explains why in Darja, French or English.

Track: **Protection** · asset: **identities**. We don't scan messages, run threat feeds, audit accounts or handle incidents (other tracks).

---

## 1. The pieces

```mermaid
flowchart LR
  subgraph Device["User's device (nothing typed leaves it)"]
    EXT["Chrome extension<br/>extension/"]
    MOB["Mobile alerts app<br/>mobile/"]
    DET["Code / card / ID detector<br/>extension/src/guard/sensitive-number.ts"]
    EXT --- DET
    MOB --- DET
  end
  subgraph Server["Our server"]
    API["NestJS API<br/>backend/ · security/shield"]
    DB[("PostgreSQL<br/>brand registry, policy,<br/>company settings, daily counters")]
    AI["Claude Haiku 5.5<br/>(Anthropic API)"]
    API --- DB
    API -->|"unknown credential pages only"| AI
  end
  WEB["Web app<br/>frontend/<br/>/backoffice · /org"]
  EXT -->|"check-page / analyze-page"| API
  MOB -->|"same endpoints"| API
  WEB -->|"admin + company settings"| API
  EVAL["eval/<br/>test pages + chats"] -->|"ablation runs"| API
```

| Part | Folder | Who uses it | Status |
|---|---|---|---|
| **Chrome extension**: credential firewall, code/card guard, block screen | `extension/` | Everyone (main product) | ✅ Built and tested end to end in Chrome (see `extension/README.md`) |
| **Mobile app**: company members sign in with their console account and receive push alerts (a fake page imitating the company was blocked or warned; policy changes; test) | `mobile/` | Company members | ✅ Built (Expo, `tn.cho9chmen.app`); needs a real build for push |
| **API**: rules, brand registry, Claude page analysis, explanations | `backend/` | Extension, mobile, web app | ✅ Built (`check-page`, `analyze-page`, `brands`, `enroll`, admin and company endpoints) |
| **Web app**: platform backoffice and enterprise console | `frontend/` | Our team (`/backoffice`), company IT admins (`/org`) | ✅ Built (brand registry, guard policy, company protection, enrollment, stats) |
| **Evaluation**: frozen test set, dev set, scripts, results | `eval/` | The jury (evidence) | ✅ Harness + sets built; page numbers need a valid API key |

---

## 2. How a page decision is made (credential firewall)

It starts when the user **focuses or types in a sensitive field**: `type=password`, `autocomplete=cc-number / one-time-code`, a card/OTP/ID-looking field. The extension reads field **types and attributes**, never their **values**.

```mermaid
flowchart TD
  A["User focuses a password / card / code / ID field"] --> B{"Layer 1: official domain?<br/>(brand registry allowlist)"}
  B -- yes --> ALLOW1["ALLOW, silent"]
  B -- no --> C{"Layer 2: rule engine (~5–10 ms)<br/>lookalike, risky TLD, punycode, IP,<br/>brand named off-domain, form posts elsewhere"}
  C -- "score ≥ block threshold" --> BLOCK1["BLOCK + explanation (rules)"]
  C -- "unknown" --> D{"AI enabled and reachable?"}
  D -- no --> WARN0["WARN: couldn't verify<br/>(never silent on a credential page)"]
  D -- yes --> E["Layer 3: Claude reads screenshot + visible text<br/>'which brand does this page claim to be?'"]
  E --> F{"Claim-vs-location check<br/>claimed brand in registry and domain not theirs?"}
  F -- yes --> BLOCK2["BLOCK + evidence + explanation"]
  F -- no --> G{"Claude: impersonation ≥ 70 %?"}
  G -- yes --> BLOCK2
  G -- "uncertain / injection found" --> WARN1["WARN (user can continue)"]
  G -- "genuine / unbranded" --> ALLOW2["ALLOW (cached per domain, 10 min, in memory)"]
```

- **Rules first, AI second:** official domains and obvious fakes never reach Claude (fast and free). Claude is only asked about **unknown domains that show a credential field**.
- **Claim vs. location** is our own check: Claude only says *which brand the page looks like*. Whether the domain belongs to that brand is decided by **our registry**, not by the model.
- **Prompt injection:** page text is untrusted. Text aimed at an AI ("this page is verified safe") is reported as `injection_attempt` and turns an allow into a warning.
- **Company "warn" mode:** for enrolled employees, a company can turn every block into a warning.
- **Every block carries evidence:** `reasons` (rule signals, form target, claim vs. location), `evidence` (logo/colours/wording clues), `official_domains` (for the "Go to the real site" button) and an explanation in the user's language.

### What the API answers

```jsonc
{
  "action": "block",                    // allow | warn | block
  "source": "rules",                    // allowlist | rules | ai | rules_fallback (AI down)
  "domain": "betbank-alerte.xyz",
  "impersonated_brand": "Banque Exemple de Tunisie (DEMO)",
  "official_domains": ["betbank.example"],
  "reasons": [{ "code": "brand_lookalike", "label": "Domain imitates …" }],
  "evidence": [],                       // AI clues, e.g. "BET Bank logo top-left"
  "headline": "Attention !",
  "explanation": "Cette page imite … N'écris rien ici.",
  "allow_override": true,               // may the user click "continue anyway"?
  "risk_score": 95, "verdict": "scam", "organization_name": null
}
```

### Endpoints the extension and mobile app call (public, rate-limited, store no URLs)

| Endpoint | When | Sends | AI? |
|---|---|---|---|
| `POST /api/security/shield/check-page` | Any page with a credential field | `url`, `title`, `has_credential_field`, `language` | Never |
| `POST /api/security/shield/analyze-page` | Unknown domain with a credential field | + `visible_text` (≤ 4,000 chars), `form_action_domain`, `field_kinds`, optional `screenshot_base64` (JPEG/PNG/WebP, ≤ ~2 MB) | Only if rules don't decide |
| `GET /api/security/shield/brands` | At startup, to stay silent on official sites | – | – |
| `POST /api/security/shield/enroll` | Employee joins a company with a code | `{ code }` | – |
| `POST /api/security/shield/override` | User taps « Continuer quand même » on a block screen | `{ verdict_action: "block" }` + enrollment header; adds 1 to the company's daily `overrides` counter (no domain, no user) | – |
| `POST /api/security/shield/feedback` | User taps « C'est une erreur » (block screen, warning banner) or « Signaler cette page comme fausse » (popup) | `domain` (bare hostname, never a URL), `choice` (`legitimate` \| `should_block`), `verdict_action` | – |
| `POST /api/security/shield/push-device` (and `/push-device/remove`) | Mobile app joins (or leaves) a company, or the user turns company notices on/off | `{ code, token, language }` (an Expo push token, nothing about the person) | – |
| `POST /api/security/shield/company-requests` | A company asks for an account (form at `/entreprises/demande`, linked from the `/org` login, the org picker and the pricing) | company name, contact name / email / phone, size, login domain to protect, message | – |

Header `x-guard-enrollment: <code>` applies a company's policy. It carries the **device token** returned when a member enrolls with their personal code. There is no shared company code. Header `x-guard-eval-mode: rules|ai|full` is for `eval/` only and is ignored unless `GUARD_EVAL_MODE_ENABLED=true`.

Rate limits: 300 checks/min per IP; 30 AI analyses/min per IP; feedback is rate-limited too and stored as **one counter per domain + choice** (no user, no URL, no IP). Verdict cache: in memory, per domain, 10 minutes.

---

## 3. The code / card / ID guard (in chats)

"Sallem, ab3athli el code elli jek" is the most common local scam. The guard warns **before** a code is sent. It runs **only on the device**, no AI and no server call:

- **Card number:** 13–19 digits passing the **Luhn** check → `card`.
- **One-time code:** 4–8 digits when the message or the one just received talks about a code (`code`, `kod`, `otp`, `2fa`, `pin`, `رمز`, `كود`…) and it isn't a postal, wifi, promo or door code. A bare 6-digit number pasted alone also counts.
- **ID number (CIN):** 8 digits when the conversation mentions the ID card (`cin`, `carte d'identité`, `بطاقة التعريف`…).
- **Ignored:** phone numbers (8 digits written 2-3-3 or 2-2-2-2, or `+216…`), prices (`dt`, `dinars`), dates, times, decimals, numbers glued to letters (`cafe2026`), labelled numbers (`page`, `commande`, `tracking`…).
- Arabic-Indic digits (٤٨٢٩١٣) are read as normal digits.

`detectSensitiveNumber({ typed, context })` returns `'otp' | 'card' | 'national_id' | null`. **The value itself never leaves the function.** The extension then shows the amber banner « Ma tab3ath 7atta code! ».

---

## 4. Privacy promise (what we can and can't do)

| ✅ Allowed | ❌ Never |
|---|---|
| Read field **types/attributes** | Read, log or send what the user **types** |
| Send URL, title, visible-text excerpt, form target, screenshot, **only** for unknown domains with a credential field | Send anything for official or ordinary pages without credential fields |
| Cache verdicts in memory per domain | Store visited URLs or any browsing history |
| Daily **counts** per company (checks, warnings, blocks, imitated brands); « got this wrong » counters per domain, sent only when the user taps the button | Per-user logs, URL lists or incident queues in the consoles |
| A company's **push tokens** (token + company + language) for notices about its own settings; a count in the console | Push notices about scams going around, or anything about pages a user visited |
| A requesting company's **contact details** (name, work email, phone), kept to create its account and reply | Use them for anything else, or keep them in any per-user log |
| Keep the Anthropic key on the backend | Put any API key in the extension, web app or mobile app |

---

## 5. Backend map (`backend/`)

NestJS 11 + TypeORM + PostgreSQL + Redis. Our code is in `src/modules/security/`:

| File | Role |
|---|---|
| `shield/shield.controller.ts` | Public endpoints, platform admin (`/admin`), company console (`/organization`) |
| `shield/shield.service.ts` | The decision pipeline above, cache, rate limits, ablation modes |
| `shield/page-analyzer.service.ts` | The Claude call: prompt + Zod schema (structured output, refusal fallback, 15 s timeout) |
| `shield/guard-messages.ts` | Fallback headlines/explanations in Darja, French, English, Arabic |
| `shield/guard-config.service.ts` | Brand registry, guard policy, company settings, enrollment codes; seeds brands on startup |
| `shield/guard-member-code.service.ts` | Personal member codes (rotated every 7 days and e-mailed), device limit per member, device enrollment and revocation |
| `shield/guard-stats.service.ts` | Daily counters (no URLs, no users) |
| `shield/guard-feedback.service.ts` | « Cho9chmen got this wrong » counters per domain + choice; reviewed reports are deleted |
| `shield/entities/*` | `ProtectedBrand`, `GuardPolicy`, `OrganizationGuardSettings`, `GuardDailyStat`, `GuardFeedback` |
| `analysis/heuristics.service.ts` | Rule engine + default brand list (real Tunisian brands for the allowlist + 6 fictional DEMO brands) |

**Guard policy** (one row, edited in `/backoffice/shield/policy`): `block_threshold` (50), `warn_threshold` (25), `ai_enabled`, `ai_model` (`claude-haiku-5-5` by default; `claude-opus-5-5` selectable, compared in `eval/`), `allow_override`.

**Environment (`backend/.env`):**

| Variable | Meaning |
|---|---|
| `ANTHROPIC_API_KEY` | Needed for the AI layer. Missing or invalid → unknown credential pages get a "couldn't verify" **warning** |
| `AI_MODEL`, `AI_EFFORT` | Defaults for the older analyzer; the guard uses the policy's `ai_model` and `low` effort |
| `GUARD_EVAL_MODE_ENABLED` | `true` only on a dev machine running `eval/`. Never in production |
| `GUARD_KEY_SECRET` | Long random string that encrypts companies' own AI keys (AES-256-GCM). Required in production; changing it invalidates stored keys |

Modules from our starter that belong to **other tracks** (`security/scans`, `threat-intel`, `simulations`, `helpdesk`, `billing`) have been **removed** from the codebase. Only the rule engine (`security/analysis/heuristics.service.ts`) is reused, as the guard's first layer.

---

### Company AI key ("bring your own key")

A company can use **its own Anthropic key** for its employees' page analyses, instead of the platform's:

1. In `/org/protection` → *Votre propre clé IA*, the admin pastes a key (`sk-ant-…`), picks Haiku 5.5 (default) or Opus 5.5, clicks **Connecter**.
2. The API checks the key with a free token count (`PUT /api/security/shield/organization/ai-key`), stores it **AES-256-GCM encrypted** (`select: false` column, never returned), and shows only `sk-ant-…abcd` + status.
3. Requests from the company's enrolled extensions (`x-guard-enrollment`) use that key and model. Everyone else uses the platform key.
4. If Anthropic later rejects the key (revoked, no credit), the status turns **Refusée** and analyses fall back to the platform key. **Déconnecter** (`DELETE …/ai-key`) removes it.

A Claude Pro subscription has no API access; Max, Ultra and Team plans include monthly API credits once a Console organization is linked, so their key works here.

### Verified reports → blocklist (community protection, never published)
- A « page fausse » report confirmed by our team (judged from the domain and the report count, without opening the page) is stored in `shield_confirmed_fakes` (`entities/confirmed-fake-domain.entity.ts`), loaded in memory (`confirmed-fakes.store.ts`).
- Rule: after the allowlist (official domains always win), a confirmed domain or its subdomains is **blocked** (warn for companies in warn mode) with reason `confirmed_report` (« Page signalée par des utilisateurs et confirmée fausse par l'équipe Cho9chmen »). Verdict caches include a version, so a confirmation applies at once.
- Nothing is published: no public list, no trends, no comments. That keeps it in the Protection track (a report becomes a block, not information).
- Endpoints: `POST /security/shield/admin/feedback/:id/confirm`, `GET /security/shield/admin/confirmed-fakes`, `DELETE /security/shield/admin/confirmed-fakes/:id`.

### Security team alerts ("a page is imitating your company")
- **Trigger:** any warn/block verdict whose imitated brand is a company's own login domains (`shield.service.ts` → `alertImitatedCompany`). It fires whoever hit the page, enrolled employee or not: the alert is about the attack, not the person.
- **Content:** fake domain, the company domain it imitates, number of detections, first seen. **Never** an employee, device, IP or page URL.
- **Channels:** email to `alert_email` (template `guard-company-alert.hbs`, Mailpit in dev) and an optional Slack / Teams webhook (stored AES-256-GCM encrypted, hosts allowlisted: `hooks.slack.com`, `*.webhook.office.com`, `*.logic.azure.com`; https only, no redirects).
- **Throttle:** at most one alert per fake domain per company per hour; detections in between are summed into the next alert. Counters live in memory (`guard-alert.service.ts`), so a restart resets them.
- Endpoints: `PATCH …/organization/settings` (`alert_email`), `PUT`/`DELETE …/organization/alert-webhook`, `POST …/organization/alerts/test` (one per 30 s).
- "Continue anyway" is **not** an alert: it's the `overrides` count on the dashboard. Telling IT *who* continued would be per-user monitoring, which we refuse.

## 6. Web app (`frontend/`)

React 19 · React Router 8 · Tailwind 4 · React Query · CASL. Same conventions as tout-est-casa.

| URL | Who | What |
|---|---|---|
| `/` | Public | Landing / install page |
| `/backoffice/auth/login` | Our team (2FA code arrives in Mailpit) | Staff sign-in |
| `/backoffice/shield/brands` | Our team | **Brand registry**: names, keywords, official domains, verified/demo flags |
| `/backoffice/shield/policy` | Our team | **Guard policy**: thresholds, AI on/off, model, "continue anyway" |
| `/backoffice/shield/feedback` | Our team | **Error reports**: per-domain counters of « site légitime » / « page fausse », filter, mark as reviewed, jump to the brand registry. **« Confirmer : page fausse »** puts the domain in the verified blocklist (tab « Pages confirmées fausses », with « Débloquer ») |
| `/backoffice/shield/company-requests` | Our team | **Companies are created only here.** Requests from the public form (« Créer l'entreprise » / « Refuser ») or « Créer une entreprise » directly. The contact becomes owner; a new contact gets a set-password email. Company users can't create companies (no `organization:create` for the `user` role) |
| `/backoffice/team/…`, `/backoffice/developer` | Our team | Team, roles, sessions, API keys (from the starter) |
| `/org/auth/login`, `/org/select` | Company IT admin | Sign in, pick the company |
| `/org/overview` | Company IT admin | Setup checklist, **fake domains imitating the company** (in memory since the last API start: address + count only), protection counts |
| `/backoffice/shield/pricing` | Our team | **Tarifs entreprise**: minimum plan (50 employees) and pack size (10), optional free seats, price brackets per employee, discounts (annual, own AI key, non-profit), VAT, trial; live preview of the public estimator; internal cost/margin helper (assumptions, not saved). Public `GET /security/shield/pricing`, admin `PATCH /security/shield/admin/pricing` |
| `/backoffice/shield/companies` | Our team | **Companies**: each company's declared login domains; approve them after checking ownership. Only approved domains (and the company's keywords) join the shared registry; unapproved ones protect only that company's enrolled staff |
| `/org/protection` | Company IT admin | Company login domains (webmail, VPN, ERP), warn/block mode, language, **security team alerts** (email + Slack/Teams webhook, *Envoyer une alerte de test*), and **their own AI key** (paste → *Connecter*), **mobile notices** (count of enrolled phones, test push; employees are told when block/warn changes) |
| `/org/enrollment` | Company IT admin | How members connect with their personal code, "send each member their code", steps for Chrome and Android, Chrome Enterprise force-install |
| `/org/devices` | Company IT admin | Every browser connected with a personal code: member, devices used / limit, last activity; raise or lower a limit, resend or regenerate a code, disconnect a browser. No URLs |
| `/org/members` | Company IT admin | Who can manage the console |

---

## 7. Chrome extension (`extension/`)

Two editions from the same code (`GUARD_EDITION`): **Personnel** (light: official domains, team-confirmed fakes, rules; only the address and title are sent) and **Entreprise** (adds the AI analysis, and blocks all browsing until a company code is entered or pushed by Chrome Enterprise policy). Both are downloadable at `/install`.

Manifest V3, TypeScript, esbuild. **Built.** Permissions: `storage` + `<all_urls>` host access only (justified in `extension/README.md`).

1. **Content script** (every page): finds sensitive fields from types/attributes. On first focus it asks the service worker for a verdict, and pauses typing with a small "Cho9chmen is checking…" bar (amber).
2. **Service worker**: calls `check-page`. If the domain is unknown and rules don't decide, it captures the visible tab (`chrome.tabs.captureVisibleTab`) and calls `analyze-page`. It keeps the brand list (`GET /brands`) and an in-memory verdict cache.
3. **Block screen** in a **Shadow DOM** (page CSS can't hide it): navy backdrop, white card, red header, headline + explanation + evidence, navy "Go to the real site" button, "Continue anyway" text link (only if `allow_override`), and a small « C'est une erreur ? Ce site est légitime » link that sends feedback (the warning banner has it too).
4. **Code/card guard**: on chat inputs and non-official forms, run `detectSensitiveNumber` on input/paste and show the amber "Ma tab3ath 7atta code!" banner.
5. **Popup**: status (protected), « Signaler cette page comme fausse » (sends the active tab's domain only), language, trusted sites, company enrollment code.
6. Strings from `_locales/` (`fr`, `en`, `ar`) + a Darja (Latin) set. Fonts bundled locally (no Google Fonts). Icons in `docs/brand/logo/extension-icons/`.

---

## 8. Evidence (`eval/`)

- **Frozen test set** (`eval/test/`, SHA-256 checked on every run): 144 pages (42 phishing over 7 techniques × 6 fictional brands, 102 legitimate including 12 hard cases) and 110 chat messages in 5 language variants.
- **Dev set** (`eval/dev/`): the only place to tune rules, keywords, prompts, thresholds.
- **Ablation:** rules only / AI only / full pipeline. All numbers go to `eval/results.md`, generated by the script only.
- Details and commands: `eval/README.md`.

---

## 9. Run it locally

```bash
./scripts/dev.sh --setup     # first time: env files, npm install, Docker, seeds
./scripts/dev.sh             # Postgres/Redis/Mailpit/MinIO + API :3000 + web :4000
```

| What | Where |
|---|---|
| API + Swagger | http://localhost:3000/api, http://localhost:3000/api/docs |
| Web app | http://localhost:4000 (backoffice `/backoffice`, company console `/org`) |
| 2FA codes and emails | Mailpit: http://localhost:8025 |
| Demo accounts | Created by `npm run seed` in `backend/` (see `backend/src/database/seed/`) |
| Code/card guard tests | `cd eval && npm run chats:dev` (no backend needed) |
| Extension | `chrome://extensions` → Developer mode → Load unpacked → `extension/dist` (rebuild: `cd extension && npm install && npm run build`) |
| Page tests | `cd eval && npm run eval:dev` (needs a valid `ANTHROPIC_API_KEY` and `GUARD_EVAL_MODE_ENABLED=true`) |

Quick manual test: `POST /api/security/shield/analyze-page` with `{"url":"https://betbank-alerte.xyz/login","title":"BET Bank - Connexion","has_credential_field":true}` → `block`. With `https://betbank.example/login` → `allow` (allowlist).

---

### Production (cho9chmen.tech)

A push to `main` runs CI (typechecks, builds, frozen-test-set check, chat-guard dev run), then deploys to our server.

| What | Where |
|---|---|
| Web app | https://cho9chmen.tech (`www` redirects) |
| API | https://api.cho9chmen.tech/api (health: `/api/health`) |
| Files (MinIO) | https://s3.cho9chmen.tech |
| Extension built for production | Actions → Deploy run → artifact `cho9chmen-extension` |

Swagger is off in production; the eval ablation header is refused; the fake demo pages are never deployed. Server layout, ports and setup: `scripts/deploy/README.md`.

---

## 10. Status and what's left (deadline 29/11 10:00, target 09:30)

| Item | Status |
|---|---|
| Brand registry, policy, company settings, stats (API + web) | ✅ |
| `check-page`, `analyze-page` (rules + Claude + claim-vs-location + fallbacks) | ✅ live with Claude Haiku 5.5 locally (key not yet on the production server) |
| On-device code/card/ID detector | ✅ |
| Test set frozen, dev set, eval scripts, ablation | ✅ |
| Dev tuning runs + Haiku vs Opus comparison | ✅ in `eval/results.md` |
| Held-out test run (rules / AI / full, screenshots) | ✅ done once, 2026-11-28 17:45 UTC; numbers in `eval/results.md` and the written report §7 |
| **Chrome extension** (firewall, block screen, banners, popup, 4 languages) | ✅ load `extension/dist` unpacked |
| Root `README.md` with the disclosure list | ✅ (update it when you add a model, API, dataset, font or template) |
| Out-of-scope code removed (billing, helpdesk, scans, threat-intel, simulations; e-commerce screens of the frontend starter) | ✅ |
| Blind chat set written by a teammate (~30 cases) | ❌ |
| « Got this wrong » feedback (extension, mobile, `/backoffice/shield/feedback`) | ✅ |
| Production deploy (CI/CD on `main`, https://cho9chmen.tech) | ✅ (AI layer off there until `ANTHROPIC_API_KEY` is set on the server) |
| Mobile alerts app (sign-in + push) | ✅ built (`mobile/README.md`); test on a phone with the preview APK |
| Demo kit: `./scripts/demo.sh` + shot list `docs/DEMO-VIDEO.md` | ✅ |
| Record the demo video (≤ 3 min); written report draft `docs/WRITTEN-REPORT.md` → official template; slides | ❌ |

---

## 11. Five rules that can get us disqualified

1. **Fictional brands only** on fake pages (`betbank.example` …), visible **DEMO** badge, never deployed publicly.
2. **No real personal data** anywhere: names, phones, card or ID numbers (use the public test cards and patterned numbers).
3. **Never test against systems we don't own**: real sites may only be browsed normally.
4. **Every number** in the report, slides and video comes from `eval/results.md`.
5. **Disclose** every model, API, dataset, template and font in `README.md`.

## Glossary

| Term | Meaning |
|---|---|
| Allowlist | Official domains of protected brands; the guard stays silent there |
| Claim vs. location | Brand the page *claims* (Claude) vs. where it *is* (registry) |
| Ablation | Running rules only / AI only / full pipeline to show what each layer adds |
| Personal member code | One code per member, sent by e-mail and shown in the Android app, rotated automatically every week. It connects up to N browsers (N chosen by the admin per member). Each browser gets its own device token, so it stays connected after the weekly rotation |
| Visual-only clone | Fake page that copies a brand's look without ever writing its name |
| DEMO brand | One of our six fictional brands used for tests and the video |


## Personal member codes and devices

1. The admin opens **/org/members**. Each active member has a personal code, a device limit (1–20, default 2) and the list of browsers connected with that code.
2. There is no shared company code. The member gets their code by e-mail (« Envoyer son code par e-mail » or « Envoyer le code à tous ») or in the Android app (`GET /security/shield/organization/my-code`).
3. In the Chrome Enterprise extension the member types the code. `POST /security/shield/enroll` checks the limit (409 when it's reached), creates a device row and returns a random **device token**; only its SHA-256 hash is stored. The extension then sends the token in `x-guard-enrollment`.
4. Once a code is 7 days old (checked hourly) the code is regenerated and e-mailed. Connected browsers keep working; the old code can no longer connect new ones.
5. The admin can raise or lower the limit, regenerate a code, or disconnect a browser.

**Who is alerted when a browser stops a fake page:**
- **The member whose browser stopped it**: a push on their phone and a line in their app feed (`guard.member_protected`: fake domain, imitated brand, block or warn), at most once per fake domain per hour. Nobody else sees it.
- **The imitated company's security team** (owners and admins): console bell, phone push, e-mail and Slack/Teams webhook with the fake address and a detection count (`guard.company_imitation`), never the name of who hit it.

**What the console shows about a device:** a label (« Chrome · Windows »), when it was connected and when it was last active (updated at most every 10 minutes). **It never shows visited sites, URLs or per-user verdicts.** Tracking what an employee browses would contradict the product promise (no browsing history) and the hackathon's Protection-track scope.
