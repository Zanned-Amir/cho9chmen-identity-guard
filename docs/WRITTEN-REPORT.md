# Written report: draft (TuniHack 12.0)

> Draft following the structure of the specification book §7.3. Copy it into the **official template** when the organisers send it.
> **Every number comes from `eval/results.md`.** Held-out results: test run of 2026-11-28 17:45 UTC (Claude Haiku 5.5, screenshots). Cells still marked **⏳** wait for the team (names, the teammate's blind chat set, the measured cost per analysis from the Anthropic usage console).

---

## 1. Team and project title

**Cho9chmen Identity Guard (شقشمان)**: an AI credential firewall against AI-cloned phishing pages.
Team: ⏳ *(names)* · Repository: `cho9chmen-identity-guard` · Live: https://cho9chmen.tech (API `api.cho9chmen.tech`) · Slogan: « مع الشقشمان تحس بالامان »

## 2. Track selected

**Protection (§4.4).** Protected asset: **identities** (passwords, one-time codes, card numbers, national ID numbers). We place a safeguard around this asset **while the attack is in progress**: the user has already clicked the scam link or is already in the scam chat.

## 3. The threat and the parties affected

Generative AI lets attackers clone a bank, wallet, telecom or webmail login page in minutes and host it on a domain a few hours old, then send the link by SMS, WhatsApp or social media in convincing Darja or French. A second, very common local scam asks for the one-time code directly: *"Sallem, ab3athli el code elli jek"*. Blocklists are late by design (the domains are new) and a perfect clone fools careful users.

**Affected:** individuals (students, families, older users) who lose money, accounts and identity; small-business employees whose work accounts are taken over; banks and wallets whose customers are robbed in their name.

## 4. Objective (verifiable)

| # | Objective | Measured on | Target |
|---|---|---|---|
| O1 | Block credential entry **before submission** on phishing pages | 42 held-out phishing pages (6 fictional brands × 7 techniques, incl. visual-only clones and prompt injection) | ≥ 95 % blocked |
| O2 | Don't block legitimate sites | 102 held-out legitimate pages (official, ordinary, 12 hard cases) | ≤ 2 % false blocks |
| O3 | Catch code / card / ID sharing in chats | 110 held-out chat messages in Darja (Latin and Arabic script), French, English, Arabic | ≥ 90 % caught, ≤ 5 % false alerts |
| O4 | Low friction | Every test page | Rules < 50 ms (p95), AI verdict < 4 s (p90), 0 interruptions on official sites |
| O5 | Understandable decisions | 30 blocks reviewed by a teammate | ≥ 90 % name a correct reason |

## 5. The solution and the role of AI

**Operating principle.** A Chrome extension watches for the moment a user focuses a password, card, one-time-code or ID field. Typing is paused for that page and three layers decide:

1. **Official-domain allowlist** (brand registry): the real site is never interrupted.
2. **Rule engine** (~6 ms): lookalike domains, risky TLDs, punycode, raw IPs, a brand named off-domain, a form posting to another domain.
3. **Claude page analysis** (Haiku 5.5), only for unknown domains with a credential field: Claude reads the **screenshot and visible text** and says which brand the page claims to be, with evidence. **Our registry** then checks whether the domain belongs to that brand (*claim vs. location*).

Fake → a full-screen block screen **before a single character is typed**, with evidence (fake vs. real domain, reasons) and an explanation in Darja, French, English or Arabic. Unsure or AI unreachable → a warning, never silence. A second guard runs **fully on the device**: it recognises a one-time code, a card number (Luhn check) or a CIN number typed or pasted into a chat and warns « Ma tab3ath 7atta code! ».

**When Cho9chmen is wrong.** A block or warning screen has a « C'est une erreur ? Ce site est légitime » link, and the extension popup has « Signaler cette page comme fausse ». Only the domain, the verdict shown and the user's choice are sent, counted per domain (no user, no full URL, no IP). Our team reviews these counters in the backoffice and fixes the brand registry or the rules. A « page fausse » report that the team confirms (from the domain and the number of reports, without opening the page) puts the domain on a **verified blocklist**: from then on, typing credentials there is blocked for every user, with the evidence « signalée par des utilisateurs et confirmée par l'équipe Cho9chmen ». Users protect each other, but nothing is ever published and nobody is publicly accused.

**For companies.** A web console lets a company register its own login pages (webmail, VPN, ERP), choose block or warn-only, decide whether employees may continue past a block, and enroll staff with a code (or automatically through a Chrome Enterprise policy). Its security team gets an **alert** (email, Slack or Teams) when a page imitating those login pages is stopped: the fake domain and a count, never an employee's name. The dashboard shows counts only (checks, warnings, blocks, "continued anyway"). A company's domains protect its own staff at once, but join the shared registry only after **our team approves them**, so nobody can make a fake domain "official" by declaring it.

**Why AI is necessary.** AI clones live on brand-new domains that no list knows, and the most dangerous ones never write the brand's name, so there's nothing for a URL rule to match. Deciding that a page *looks like* BET Bank needs to understand the page itself (logo, colours, layout, wording). The ablation (§7) shows what the AI layer adds over rules.

**Our own contribution.** Moment-of-entry credential firewall; three-layer decision with ablation; claim-vs-location check against our registry; Tunisian rule engine and brand registry; on-device multilingual code/card/ID detector; prompt-injection handling; a public benchmark of fictional Tunisian-brand clones with a frozen test set.

## 6. Data, models and tools

- **Model:** Claude Haiku 5.5 (`claude-haiku-5-5`) via the Anthropic API, chosen for cost and speed (≈ 3–4k input tokens per analysed page incl. a 1,334-token screenshot); Claude Opus 5.5 compared on a fixed dev subset (every 3rd dev page: 6 phishing, 10 legitimate; AI-only mode, screenshots): Haiku blocked 6 / 6 phishing pages, Opus 5 / 6 (1 warned), both with 0 / 10 legitimate pages flagged; median latency 2,195 ms (Haiku) vs 3,102 ms (Opus). Haiku is at least as accurate here, faster and much cheaper. Structured output (Zod schema), refusal fallback, 15 s timeout, low effort. Called only from our backend, and only for unknown domains with a credential field.
- **Data (synthetic only):** six fictional brands on `.example` domains; generated phishing and legitimate pages, each with a visible DEMO badge; invented phishing domains, never visited or deployed; synthetic chat messages; patterned phone/ID numbers; publicly documented test card numbers.
- **Tools:** NestJS, PostgreSQL, React, Chrome Manifest V3, esbuild, Playwright and Chrome for Testing (evaluation), our own pre-existing backend/frontend starters. Full list: `README.md` → Disclosure.

## 7. Evidence

### 7.1 Method

- **Held-out test set frozen before any tuning** (`eval/test/`, SHA-256 `adf22ddb…e16`, frozen 2026-11-28 12:42 UTC; every run checks it). Tuning only on `eval/dev/`.
- **Pages:** 144 (42 phishing / 102 legitimate). Techniques: lookalike + risky TLD, brand in title on an unrelated domain, **visual-only clone**, form posting elsewhere, typosquat OTP page, free-hosting subdomain with a **prompt-injection** paragraph, raw IP / punycode. Legitimate: the brands' official pages, 72 ordinary logins and checkouts, 12 hard cases (honest sites that mention a protected brand).
- **Chats:** 110 (52 should alert / 58 should not), including phone numbers, prices, dates, postal / wifi / promo / door codes, order and tracking numbers, IBAN/RIB and 16-digit numbers failing the Luhn check.
- **Ablation:** rules only · AI only (Claude alone, no allowlist, rules or registry) · full pipeline. Same requests, same pages.

### 7.2 Results on unseen cases

**Code / card / ID guard (test set, on-device):** 52 / 52 caught, 0 / 58 false alerts, 0 wrong kinds, p95 0.046 ms. Per language: Darja Latin 16/16, French 15/15, English 11/11, Arabic 8/8, Darja Arabic script 2/2; false alerts 0 in every language.
*Caveat we report openly:* the same author wrote this test set and, minutes later, the detector (test frozen first, tuning on dev only). The score is likely optimistic; a blind set by a teammate ⏳ gives an independent figure. Darja in Arabic script has no negative cases in the test set.

**Credential firewall (test set):**

Model: Claude Haiku 5.5, screenshots sent. One run, after all tuning.

| Mode | Phishing blocked | Phishing warned / allowed | Legit falsely blocked | Legit warned | Official sites interrupted | Latency p50 / p90 |
|---|---|---|---|---|---|---|
| Rules only | 36 / 42 (85.7 %) | 0 / 6 | 1 / 102 (1.0 %) | 0 | 0 / 18 | 4 / 5 ms |
| AI only | 37 / 42 (88.1 %) | 4 / 1 | 0 / 102 (0.0 %) | 5 | 0 / 18 | 2,022 / 2,440 ms |
| **Full pipeline** | **39 / 42 (92.9 %)** | **3 / 0** | **2 / 102 (2.0 %)** | 7 | **0 / 18** | 1,801 / 2,248 ms |

**What the ablation shows.** Rules alone let 6 phishing pages through; the full pipeline lets **none** through (39 blocked, 3 warned). The difference is the **visual-only clones** (no brand name anywhere in the URL or text): rules 0 / 6, full pipeline 3 / 6 blocked and the other 3 warned. In the other direction, the AI alone **allowed** a typosquat (`medinamall.com`) that the rules block, so neither layer is enough on its own. The AI is called only when rules don't decide (89 AI calls for 144 pages in full mode).

**Tuning history (dev set only, Haiku 5.5, screenshots).** The first prompt blocked 17 / 18 dev phishing pages but **warned on 9 of 30 legitimate pages** (ordinary sites with their own login). We narrowed when the AI may answer "uncertain"; the final prompt gave 15 / 18 blocked, 3 warned, 0 allowed, 1 legitimate page warned. A further change let one phishing page through and was reverted. All runs are in `eval/results.md`.

### 7.3 False positives

Two legitimate pages out of 102 were blocked (full pipeline), both from the 12 deliberately hard cases (honest sites that mention a protected brand):

- **T-P138**, `blog-astuces-mail.com/commentaires`: a tips blog about a (fictional) mail brand with its own comment login. Blocked **by the rules**: the brand name on a domain that isn't the brand's, next to a password field (`brand_off_domain`, `credential_form_on_lookalike`). This is the price of catching "brand in title" clones with rules alone.
- **T-P142**, `e-services-mairie-exemple.org/compte`: a municipal e-services page asking for an **ID card number**. Blocked **by the AI layer** (with the `complex_domain` rule signal): an unknown site collecting a national ID read as an official-service imitation.

Seven more legitimate pages got a **warning** (not a block), e.g. `pharmacie-de-garde-info.com`, `souk-en-ligne-sfax.com`: the AI was uncertain about an unknown site with a login or checkout. The user can continue in one tap, and every block or warning carries a « C'est une erreur » report that reaches our backoffice.

### 7.4 False negatives (at least one explained)

**Misses (full pipeline): none.** No phishing page was allowed. The weakest results are the **3 phishing pages that were only warned**, all visual-only clones:

- **Explained: T-P017**, `wallet-signin-check.net`. It copies the look of the fictional wallet "Sahla Pay" (colours, layout, a wallet sign-in form) but never writes the brand's name. The **rules** see nothing: no brand keyword, no risky TLD. The **AI** recognised a wallet sign-in on an unrelated domain but could not name *which* brand from the logo alone, so it answered "uncertain". Without a named brand, the claim-vs-location check can't run, and our rule "uncertain → warn, never block" applies. The user is still stopped before typing, with a warning instead of a block. A better logo match (e.g. reference logos of registered brands given to the model) is the obvious next step.
- The other two: T-P015 (telecom "bonus" page) and T-P018 (mailbox-quota page), same pattern.
- **AI-only miss:** T-P030 `medinamall.com/code` (typosquat of a mail brand) was **allowed** by the AI alone and **blocked by the rules** in the full pipeline.
Known structural misses, already true by design:

- **Phones are not protected at the moment of typing yet:** the guard runs in desktop Chrome. Our Android app only carries alerts for company members (push when a fake page imitates their company); protecting typing on a phone would need a keyboard or accessibility service, which we chose not to build.
- **Login forms inside iframes** aren't checked by the extension yet.
- **A phishing page on a compromised legitimate domain** passes the domain rules; only the AI layer can catch it.

## 8. Limitations and responsible AI

- **Privacy:** typed values never leave the device. A screenshot and the visible text are sent only for unknown domains that show a credential field. No browsing history; verdicts are cached in memory per domain for 10 minutes. Company consoles show **counts only**.
- **No workplace surveillance:** the company console never shows who visited what or who clicked "continue anyway"; alerts name the attacker's domain, not the employee.
- **False accusations:** we block **pages**, never accuse **people**. Every block shows its evidence and a one-tap « C'est une erreur » report. Uncertain cases are warnings. "Continue anyway" stays available unless a company disables it.
- **Prompt injection:** page text is untrusted. Text addressed to an AI checker is flagged and never followed (tested by the `free_hosting_prompt_injection` technique).
- **Fairness:** explanations and the chat guard are evaluated per language (Darja Latin and Arabic script, French, English, Arabic).
- **AI failure:** if the AI is unavailable, rules still protect and unknown credential pages get a warning (observed live during development with a rejected API key).
- **Limits:** desktop Chrome only (the Android app carries company alerts, it doesn't filter pages); iframes not covered; synthetic test data may not match real attacks; the brand registry must be maintained; external AI dependency and cost per analysis (⏳ measured cost).

## 9. Future work

A notification-listener reminder when a bank code arrives by SMS; iframe coverage; on-phone protection at the moment of typing; password-reuse alert (salted hashes kept on the device); an on-premise model option for enterprises; a pilot with one bank or wallet as a verified brand partner. Other tracks (message scanning, threat feeds, incident response) stay outside this submission.

**Path to deployment (proposed, not validated with customers).** Free for individuals. Companies subscribe from 50 employees, then in packs of 10, cheaper as the team grows: 6 DT per employee per month (50–199), 5.5 DT (200–499), 5 DT (500–999), 4.5 DT (1,000+), on quote above 2,000 (excl. VAT); annual billing −17 %, the company's own AI key −10 %, schools, NGOs and the public sector −30 %; 30-day trial. Our team edits these values in the backoffice (« Tarifs entreprise »), and the public site shows them with a live cost estimator. Banks and brands pay (on quote) to be verified in the registry, so copies of them are blocked for every user. For reference, public per-seat prices: phishing awareness training $1.63–3.75 per month (KnowBe4, 3-year term) and a business password manager $8.99 per month (1Password Business, billed yearly).
