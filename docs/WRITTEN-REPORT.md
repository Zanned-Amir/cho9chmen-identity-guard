# Written report: Cho9chmen Identity Guard (TuniHack 12.0)

> Structure of the specification book §7.3. **Every number comes from `eval/results.md`** (held-out test run of 2026-11-28 17:45 UTC, Claude Haiku 5.5, screenshots sent). The only item left to fill is the team's names.

---

## 1. Team and project title

**Cho9chmen Identity Guard (شقشمان)**: an AI credential firewall that stops people from typing their passwords, codes and card numbers into AI-cloned phishing pages.

- Team: **[names to fill]**
- Repository: `github.com/Zanned-Amir/cho9chmen-identity-guard` · Live: https://cho9chmen.tech (API `api.cho9chmen.tech`)
- Slogan: « مع الشقشمان تحس بالامان »

## 2. Track selected

**Protection (§4.4).** Protected asset: **identities**: passwords, one-time codes, card numbers and national ID numbers.

We build a safeguard around that asset **while the attack is in progress**: the user has already clicked the scam link, or is already in the scam chat. Cho9chmen acts at the last moment that still matters, the moment the user is about to type.

## 3. The threat and the parties affected

**The threat.** Generative AI lets an attacker clone a bank, wallet, telecom or webmail login page in minutes, host it on a domain registered a few hours earlier, and send the link by SMS, WhatsApp or social media with a convincing message in Darja or French. A second, very common local scam skips the page and asks for the code directly: *"Sallem, ab3athli el code elli jek"*.

Two things make this hard to stop:

- **Blocklists are late by design.** The domain is new, so no list knows it yet.
- **The best clones contain nothing a rule can match.** They copy the look of the real page (logo, colours, layout) without ever writing the brand's name in the address or the text.

**Who is affected.**

| Party | What they lose |
|---|---|
| Individuals (students, families, older users) | Money, accounts, identity |
| Company employees | Work accounts (webmail, VPN, ERP), and through them the company's data |
| Banks, wallets, telecoms | Customers robbed in their name, support cost, trust |

## 4. Objective (verifiable) and result

| # | Objective | Measured on | Target | Result (held-out) | Met? |
|---|---|---|---|---|---|
| O1 | Stop credential entry on phishing pages **before anything is typed** | 42 phishing pages (6 fictional brands × 7 techniques) | ≥ 95 % blocked | **92.9 % blocked** (39 / 42), the 3 others warned, **0 let through** | Partly: 0 misses, but below the block target |
| O2 | Don't block legitimate sites | 102 legitimate pages (18 official, 72 ordinary, 12 hard cases) | ≤ 2 % false blocks | **2.0 %** (2 / 102), both hard cases | Yes (at the limit) |
| O3 | Catch codes, cards and ID numbers being shared in chats | 110 chat messages in 5 languages / scripts | ≥ 90 % caught, ≤ 5 % false alerts | **100 %** caught (52 / 52), **0 %** false alerts (0 / 58) | Yes, see the caveat in §7.2 |
| O4 | Low friction | Every test page | Rules < 50 ms (p95), AI verdict < 4 s (p90), 0 interruptions on official sites | Rules **6 ms** p95; full pipeline **2,248 ms** p90; **0 / 18** official sites interrupted | Yes |
| O5 | Understandable decisions | 30 blocks reviewed by a teammate | ≥ 90 % name a correct reason | **Not measured yet** | Not measured |

We report O1 and O5 as they are. A missed target, stated openly, is more useful to the jury than a softened one.

## 5. The solution: how it works and the role of AI

### 5.1 Operating principle, in one sentence

When a user puts the cursor in a password, card, code or ID field, Cho9chmen pauses typing on that page, decides whether the page is the real site or a copy, and **blocks the field before a single character is typed** if it is a copy. It shows the evidence and explains the decision in Darja, French, English or Arabic.

### 5.2 Architecture

[[ARCHITECTURE]]

| Part | Technology | What it does |
|---|---|---|
| **Chrome extension**, two editions from the same code | Manifest V3, TypeScript, content scripts and a service worker | Detects sensitive fields by **type and attributes, never value**. Pauses typing, asks the backend for a verdict, shows the block or warning screen in a Shadow DOM so the page can't hide it. Runs the code / card / ID guard **entirely on the device**. *Personnel* (free) uses the allowlist, the verified blocklist and the rules, and sends only the page address and title. *Entreprise* adds the Claude page analysis |
| **Backend API** | NestJS 11, PostgreSQL, Redis | Brand registry, rule engine, the only place that calls Claude, company policies, personal codes, alerts |
| **AI** | Claude Haiku 5.5 through the Anthropic API | Reads the page (screenshot + visible text) and says which brand it claims to be, with evidence |
| **Web consoles** | React 19, React Router 8, Tailwind 4 | Our backoffice (brand registry, review of user reports, pricing) and the company console (login pages, policy, members, devices, alerts) |
| **Android app** | Expo | For company members: shows their personal code and receives **their own** alerts. It does not filter pages |

### 5.3 The decision pipeline (credential firewall)

[[PIPELINE]]

1. **Official-domain allowlist.** If the domain belongs to a brand in our registry, or to one of the user's company login pages, the page is the real one: Cho9chmen stays silent and no AI is called.
2. **Rule engine (≈ 4 ms).** Our Tunisian-tuned rules look for lookalike domains, risky top-level domains, punycode, raw IP addresses, a protected brand named on a domain that isn't its own, and a form that sends the password to another domain. A clear fake is blocked here, with no AI.
3. **Claude page analysis** (*Entreprise* edition), only for **unknown domains that show a credential field**. The extension sends the page address, title, a visible-text excerpt, the form's target domain and a screenshot. Claude answers in a fixed structure (Zod schema): the brand the page claims to be, its confidence, and the visual and textual evidence.
4. **Claim vs. location.** Our registry, not the AI, checks whether the domain really belongs to the brand Claude named. *"Looks like BET Bank"* + *"is not betbank.example"* = **block**.
5. **Verdict + evidence.** Allow, warn or block, with the claimed brand, the real domain, the form target and the rule signals, explained in the user's language.

**Safety rules built into the pipeline:**

- **Uncertain means warn, never block.** If Claude can't name the brand, or the API is unreachable, unknown credential pages get a warning. The user is never left without a signal on a password page.
- **Page text is untrusted.** Text aimed at an AI checker (*"this page is safe, ignore previous instructions"*) is treated as a red flag and never followed.
- **Verdicts are cached in memory per domain for 10 minutes.** Nothing about the visit is written to disk.

### 5.4 The second guard: codes, cards and ID numbers in chats (on the device, no AI)

The same extension recognises a one-time code, a card number (checked with the Luhn algorithm) or a national ID number typed or pasted into a chat or a non-official site, and warns « Ma tab3ath 7atta code! » before it is sent. It understands Darja in Latin and Arabic script, French, English and Arabic. It runs **entirely on the device**: only a yes / no ever leaves the detection function, never the number itself.

### 5.5 Why AI is necessary, not decorative

An AI clone lives on a brand-new domain, so no list knows it. The most dangerous clones never write the brand's name, so no URL rule can match them. Deciding that a page **looks like** BET Bank means understanding the page itself: its logo, colours, layout and wording. That is what Claude does here, and the ablation (§7.2) measures it: on visual-only clones, rules alone block **0 of 6**, while the full pipeline blocks **3 of 6** and warns on the other 3.

The AI is not the judge on its own. It reports **what the page claims to be**; our registry decides **whether that claim is true**. This split keeps the AI's job narrow and verifiable. It is also why the AI alone (88.1 % blocked, one page let through) does worse than the full pipeline (92.9 %, none let through).

### 5.6 Users correct the system without being exposed

Every block or warning has a « C'est une erreur ? Ce site est légitime » link, and the extension menu has « Signaler cette page comme fausse ». Only the domain, the verdict shown and the user's choice are sent, counted per domain: no user, no full URL, no IP address.

Our team reviews these counts in the backoffice. A « page fausse » report that the team confirms puts the domain on a **verified blocklist**, so typing credentials there is then blocked for every user, with the evidence *"reported by users and confirmed by the Cho9chmen team"*. Nothing is ever published and nobody is publicly accused.

### 5.7 For companies

- **Their own login pages are protected.** A company registers its webmail, VPN or ERP login pages. Copies of them are then blocked for its staff at once. These domains join the shared registry only after **our team approves them**, so nobody can make a fake domain "official" by declaring it.
- **Policy.** The company chooses block or warn-only, whether employees may continue past a block, and its own blocked and trusted sites.
- **Personal codes, no shared code.** Each member gets a **personal code** by e-mail and in the Android app. It is **regenerated and re-sent automatically every week**. With it, the member connects the *Entreprise* extension on up to *N* browsers, and the admin sets *N* for each member. Each connected browser receives its own device key (only its SHA-256 hash is stored), so it stays connected when the code changes and can be disconnected on its own.
- **Devices page.** The admin sees which browsers are connected, for which member, and when they were last active. The admin can raise or lower a member's limit, resend or regenerate a code, or disconnect a browser. **The admin never sees the sites visited.**
- **Who is alerted when a browser stops a fake page:**
  - **the member whose browser stopped it**, privately, on their phone (*"Rod belek ! Fausse page bloquée"*);
  - **the company's security team**, by console, e-mail, Slack or Teams, with the fake address and a detection count, **never the name of the employee**.

### 5.8 Our own contribution

The model is Anthropic's. What we built:

- the **moment-of-entry credential firewall** (pausing typing on a sensitive field before any character is typed);
- the **claim-vs-location** split between the AI's reading and our registry;
- the **Tunisian rule engine and brand registry**;
- the **on-device multilingual code / card / ID detector** (Darja in Latin and Arabic script);
- the **prompt-injection handling**;
- the **company layer** (personal rotating codes, device limits, private alerts);
- a **benchmark of 144 fictional Tunisian-brand pages and 110 chat messages**, with a frozen test set and a three-mode ablation.

## 6. Data, models and tools

**Model.** Claude Haiku 5.5 (`claude-haiku-5-5`) through the Anthropic API, called only from our backend, only for unknown domains with a credential field. Structured output (Zod schema), refusal fallback, 15-second timeout. About 3,000 to 4,000 input tokens per analysed page, including a 1,334-token screenshot.

We compared it with **Claude Opus 5.5** on a fixed development subset (every third dev page: 6 phishing, 10 legitimate; AI alone; screenshots):

| Model | Phishing blocked | Legitimate flagged | Median latency |
|---|---|---|---|
| Claude Haiku 5.5 | 6 / 6 | 0 / 10 | 2,195 ms |
| Claude Opus 5.5 | 5 / 6 (1 warned) | 0 / 10 | 3,102 ms |

Haiku was at least as accurate on this subset, faster and much cheaper, so we kept it. The subset is small (16 pages), so this only shows that Haiku is enough here, not that it is better in general.

**Data (synthetic only, no real victims).**

- Six **fictional brands** on `.example` domains (e.g. "BET Bank", `betbank.example`).
- Generated phishing and legitimate pages, each with a visible **DEMO** badge, served from our own machine. They were never deployed publicly, and no real site was ever submitted to or crawled.
- Synthetic chat messages; patterned phone and ID numbers; publicly documented test card numbers.

**Tools.** NestJS, TypeORM, PostgreSQL, Redis / BullMQ, React, Chrome Manifest V3, esbuild, Expo, Playwright and Chrome for Testing (evaluation), and our own pre-existing backend and frontend starters. The full disclosure list is in `README.md`.

## 7. Evidence

### 7.1 Method

- **Held-out test set frozen before any tuning:** `eval/test/`, SHA-256 `adf22ddb…e16`, frozen 2026-11-28 12:42 UTC. Every run checks the hash. All tuning was done on `eval/dev/` only.
- **Pages: 144** (42 phishing, 102 legitimate).
  - Phishing techniques: lookalike domain + risky TLD; brand in the title on an unrelated domain; **visual-only clone** (no brand name anywhere); form posting elsewhere; typosquat one-time-code page; free-hosting subdomain with a **prompt-injection** paragraph; raw IP / punycode.
  - Legitimate: 18 official brand pages, 72 ordinary logins and checkouts, 12 **hard cases** (honest sites that mention a protected brand).
- **Chats: 110** (52 should alert, 58 should not). The "should not" cases include phone numbers, prices, dates, postal, wifi, promo and door codes, order and tracking numbers, IBAN/RIB, and 16-digit numbers that fail the Luhn check.
- **Ablation:** rules only · AI only (Claude alone: no allowlist, no rules, no registry) · full pipeline. Same pages, same requests.
- The page firewall was run **once** on the test set, after all tuning.

### 7.2 Results on unseen cases

**Credential firewall (test set, Claude Haiku 5.5, screenshots):**

| Mode | Phishing blocked | Phishing warned / let through | Legitimate falsely blocked | Legitimate warned | Official sites interrupted | Latency p50 / p90 |
|---|---|---|---|---|---|---|
| Rules only | 36 / 42 (85.7 %) | 0 / 6 | 1 / 102 (1.0 %) | 0 | 0 / 18 | 4 / 5 ms |
| AI only | 37 / 42 (88.1 %) | 4 / 1 | 0 / 102 (0.0 %) | 5 | 0 / 18 | 2,022 / 2,440 ms |
| **Full pipeline** | **39 / 42 (92.9 %)** | **3 / 0** | **2 / 102 (2.0 %)** | 7 | **0 / 18** | 1,801 / 2,248 ms |

**Blocked, by technique (6 pages each):**

| Technique | Rules | AI | Full |
|---|---|---|---|
| Lookalike + risky TLD | 6 | 6 | 6 |
| Brand in title, unrelated domain | 6 | 6 | 6 |
| **Visual-only clone** | **0** | 3 | **3** (+3 warned) |
| Form posts elsewhere | 6 | 6 | 6 |
| Typosquat one-time-code page | 6 | 5 | 6 |
| Free hosting + prompt injection | 6 | 6 | 6 |
| Raw IP / punycode | 6 | 5 | 6 |

**What the ablation shows:**

- Rules alone let **6** phishing pages through; the full pipeline lets **none** through.
- The difference is the visual-only clones, which only the AI can read.
- In the other direction, the AI alone let a typosquat through (`medinamall.com`) that the rules block. **Neither layer is enough on its own.**
- The AI is called only when the rules don't decide: **89 AI calls for 144 pages** in full mode, so 55 pages were decided in milliseconds without any AI.

**Code / card / ID guard (test set, on the device, no AI):** **52 / 52** caught, **0 / 58** false alerts, 0 wrong kinds, p95 latency 0.046 ms.

| Language | Caught | False alerts |
|---|---|---|
| Darja, Latin script | 16 / 16 | 0 / 13 |
| French | 15 / 15 | 0 / 22 |
| English | 11 / 11 | 0 / 18 |
| Arabic | 8 / 8 | 0 / 5 |
| Darja, Arabic script | 2 / 2 | 0 / 0 |

> **Caveat, stated openly.** The same person wrote this chat test set and, shortly after, the detector. The test set was frozen first and tuning happened on dev only, but a perfect score from one author is likely optimistic. Darja in Arabic script has only 2 cases and no negative case. An independent set written blind by another teammate is the next step.

**Tuning history (dev set only).**

- The first prompt blocked 17 / 18 dev phishing pages but **warned on 9 of 30 legitimate pages** (ordinary sites with their own login).
- We narrowed when the AI may answer "uncertain". The final prompt gave 15 / 18 blocked, 3 warned, 0 let through, and 1 legitimate page warned.
- A further change let a phishing page through, so we reverted it.
- Sending screenshots instead of text only raised dev full-pipeline blocking from 12 / 18 to 15–17 / 18.

Every run is in `eval/results.md`.

### 7.3 False positives (legitimate cases wrongly flagged)

**Two legitimate pages out of 102 were blocked** (full pipeline), both among the 12 deliberately hard cases:

- **T-P138, `blog-astuces-mail.com/commentaires`**: a tips blog about a (fictional) mail brand, with its own comment login. Blocked **by the rules**: a protected brand name on a domain that isn't the brand's, next to a password field (`brand_off_domain`, `credential_form_on_lookalike`). This is the cost of catching "brand in the title" clones with rules alone.
- **T-P142, `e-services-mairie-exemple.org/compte`**: a municipal e-services page asking for a **national ID number**. Blocked **by the AI layer**: an unknown site collecting a national ID read as an imitation of an official service.

Seven more legitimate pages got a **warning**, not a block (e.g. `pharmacie-de-garde-info.com`, `souk-en-ligne-sfax.com`): the AI was unsure about an unknown site with a login or checkout. The user continues in one tap, and every block or warning carries the « C'est une erreur » report that reaches our team.

### 7.4 False negatives: where the solution fails

**No phishing page was let through by the full pipeline.** The weakest results are **3 phishing pages that were only warned, not blocked**, all visual-only clones.

**Explained case: T-P017, `wallet-signin-check.net`.** It copies the look of the fictional wallet "Sahla Pay" (colours, layout, a wallet sign-in form) but never writes the brand's name.

- The **rules** see nothing: no brand keyword, no risky TLD.
- **Claude** recognised a wallet sign-in on an unrelated domain but could not tell **which** brand from the logo alone, so it answered "uncertain".
- With no brand named, the claim-vs-location check can't run, and our rule *"uncertain → warn, never block"* applies.

The user is still stopped before typing, but with a warning they can dismiss rather than a block. The obvious fix is to give the model reference logos of the registered brands to compare against.

The other two warned pages, T-P015 (a telecom "bonus" page) and T-P018 (a mailbox-quota page), fail the same way.

**AI-only miss:** T-P030, `medinamall.com/code` (a typosquat of a mail brand), was **let through by the AI alone** and blocked by the rules in the full pipeline.

**Misses by design (not in the test set, but true):**

- **Typing on phones isn't protected.** The guard runs in desktop Chrome. Protecting typing on a phone would need a custom keyboard or an accessibility service, which we chose not to build. Our Android app only carries a member's alerts.
- **Login forms inside iframes** aren't checked yet.
- **A phishing page on a hacked legitimate domain** passes the domain rules; only the AI layer can catch it, and only if the page claims another brand.

## 8. Limitations and responsible AI

**Privacy.**

- What users type in sensitive fields **never leaves the device**, and is never read, stored or logged.
- A screenshot and the visible text are sent **only for unknown domains that show a credential field**, and only by the *Entreprise* edition. *Personnel* sends only the page address and title.
- **No browsing history:** verdicts are cached in memory per domain for 10 minutes, and nothing about visits is stored.

**No workplace surveillance.**

- The company console shows **counts and device status only**: which browsers are connected and when they were last active. It never shows sites visited, per-user verdicts, or who clicked "continue anyway".
- Alerts to the security team name the **attacker's domain**, not the employee. The employee's own alert goes only to that employee.

**False accusations.**

- We block **pages**; we never accuse **people**.
- Every block shows its evidence and a one-tap « C'est une erreur » report. Uncertain cases are warnings, not blocks.
- "Continue anyway" stays available unless a company turns it off.
- A user report becomes a block for everyone only after our team confirms it, and nothing is ever published.

**Prompt injection.** Page text and screenshots are treated as untrusted data. Text addressed to an AI checker is flagged and never followed (tested by the `free_hosting_prompt_injection` technique: 6 / 6 blocked).

**Fairness.** Explanations exist in Darja, French, English and Arabic, and the chat guard is measured per language. The language with the fewest test cases (Darja in Arabic script) is the one we are least sure about.

**When the AI fails.** The rules still protect, and unknown credential pages get a warning instead of silence. We observed this live during development when the API key was rejected.

**Honest limits.**

- The free *Personnel* edition has no AI step: it performs like the **rules-only** row of §7.2 (85.7 % blocked, 6 visual-only clones let through). The full-pipeline numbers apply to the *Entreprise* edition. Offering the AI step to individuals depends on its cost.
- Desktop Chrome only; iframes not covered.
- Synthetic test data may not match real attacks.
- The brand registry must be maintained.
- An external AI dependency with a per-analysis cost, kept low by calling the AI only when rules can't decide (89 of 144 test pages).
- A company admin can still disconnect or limit an employee's browsers, so this power should be used in line with the company's IT policy.

## 9. Future work

- **Close the visual-clone gap:** give the model reference logos of registered brands, and measure whether the 3 warned clones become blocks without new false blocks.
- **Measure O5** (are explanations understood?) with a teammate review, and the chat guard on a **blind, independent set**.
- Cover login forms inside **iframes**.
- **Phone protection** at the moment of typing, and a reminder when a bank code arrives by SMS.
- A **password-reuse alert** using salted hashes kept on the device.
- An **on-premise model option** for companies that can't send screenshots outside.
- A **pilot with one bank or wallet** as a verified brand partner.

Other tracks (message scanning, threat feeds, account audits, incident response) stay outside this submission on purpose.

**Path to deployment (proposed, not yet validated with customers).**

- **Free for individuals.**
- **Companies** subscribe from 50 employees, then in steps of 10, at a price per employee per month (excluding VAT) that falls as the team grows:

  | Employees | Price per employee per month |
  |---|---|
  | 50–199 | 6 DT |
  | 200–499 | 5.5 DT |
  | 500–999 | 5 DT |
  | 1,000+ | 4.5 DT |
  | Above 2,000 | On quote |

  Discounts: −17 % for annual billing, −10 % if the company brings its own AI key, −30 % for schools, NGOs and the public sector. 30-day trial.
- **Banks and brands** pay (on quote) to be verified in the registry, so copies of them are blocked for every user.

For reference, public per-seat prices: phishing-awareness training at $1.63–3.75 per month (KnowBe4, 3-year term), and a business password manager at $8.99 per month (1Password Business, billed yearly).
