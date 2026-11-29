# Cho9chmen Identity Guard: written report

## 1. Team and project title

| | |
|---|---|
| Project | **Cho9chmen Identity Guard** (شقشمان), an AI credential firewall against AI-cloned phishing pages |
| Team | **SKOMPRI**: Amir Zanned, Yassine Jeridi, Momen Jebeli |
| Repository | `github.com/Zanned-Amir/cho9chmen-identity-guard` |
| Live prototype | https://cho9chmen.tech (API `api.cho9chmen.tech`) |

<div class="kpis">
<div><b>39 / 42</b><span>phishing pages blocked, the other 3 warned: <em>none let through</em></span></div>
<div><b>2 / 102</b><span>legitimate pages blocked; 0 of 18 official sites interrupted</span></div>
<div><b>52 / 52</b><span>codes and card numbers caught in chats, 0 false alerts out of 58</span></div>
<div><b>1.8 s</b><span>median verdict time of the full pipeline; the rules alone take 4 ms</span></div>
</div>

*Held-out test set, frozen before tuning; every figure in this report comes from `eval/results.md`.*

## 2. Track selected

**Protection** (specification book, section 4.4). The asset is the user's **identity**: passwords, one-time codes, card numbers and national ID numbers. Cho9chmen acts during the attack, at the last moment that still matters: when the user is about to type.

## 3. The threat addressed and the parties affected

Generative AI makes a convincing copy of a bank or webmail login page in minutes. It is hosted on a domain a few hours old and sent by SMS or WhatsApp in Darja or French. A second local scam needs no page: *« ab3athli el code elli jek »*.

<div class="chain">
<div class="step">Message<br><small>SMS, WhatsApp</small></div><div class="arr">→</div>
<div class="step">Cloned page<br><small>new domain, no brand name</small></div><div class="arr">→</div>
<div class="step hit">User about to type<br><small>password, code, card, ID</small><i>Cho9chmen acts here</i></div><div class="arr">→</div>
<div class="step bad">Account taken<br><small>money, data</small></div>
</div>

Existing tools fail for two reasons: **blocklists are late** (the domain is new) and **the best copies never write the brand's name** (no rule can match them).

Table 1. Parties affected.

| Party | What is at stake |
|---|---|
| Individuals: students, families, older users | Money, accounts, identity |
| Company employees | Work accounts (webmail, VPN, ERP) and, through them, company data |
| Banks, wallets, telecom operators | Customers defrauded in their name, support costs, trust |

## 4. The objective

Table 2. Objectives fixed before the evaluation, and results on the held-out test set.

| # | Objective | Target | Result | Met |
|---|---|---|---|---|
| O1 | Stop credential entry on phishing pages (42) | ≥ 95 % blocked | 92.9 % blocked, 3 warned, 0 let through (90.5–95.2 % over 3 runs) | Partly |
| O2 | Leave legitimate sites alone (102) | ≤ 2 % blocked | 2.0 % (2 / 102), both hard cases | Yes, at the limit |
| O3 | Catch codes, cards, IDs in chats (110) | ≥ 90 % caught, ≤ 5 % false | 100 % (52 / 52), 0 % (0 / 58) | Yes, with a caveat |
| O4 | Little friction | Rules < 50 ms p95, AI < 4 s p90 | 6 ms p95; 2,248 ms p90; 0 / 18 official sites interrupted | Yes |
| O5 | Understandable decisions (30 blocks reviewed) | ≥ 90 % correct reason | Not measured | No |

## 5. The solution: operating principle and role of AI

### 5.1 Operating principle and architecture

When a password, card, code or ID field is focused, the extension **pauses typing** and decides whether the page is real. A copy is blocked before the first keystroke, with its evidence explained in Darja, French, English or Arabic. Field values are never read.

![Architecture](figures/fig-architecture.png)

*Figure 1. Architecture. Typed values never leave the browser; the backend is the only component that calls the AI.*

The *Personnel* edition (free) uses the allowlist, the verified blocklist and the rules. The *Entreprise* edition adds the Claude analysis. The backend is the only component that calls Claude.

### 5.2 The decision pipeline

![Decision pipeline](figures/fig-pipeline.png)

*Figure 2. The decision pipeline: rules first, AI second; the AI gives a claim, our registry checks it.*

The cheap, certain checks run first, so most pages never reach the AI. Three safety rules apply:

- **Unsure means warn**, never silence (including when the AI is unreachable).
- **Page content is untrusted**: text such as "this page is safe, ignore previous instructions" is a sign of attack.
- **No browsing record**: verdicts are cached in memory per domain for 10 minutes.

### 5.3 Why the AI is necessary

A copy on a new domain that never writes the brand's name escapes every list and every rule. Only a model that **reads the page** (logo, colours, layout, wording) can say "this imitates BET Bank". The model gives the **claim**; our registry checks the **location**. Neither layer is enough alone: rules alone let 6 phishing pages through, the AI alone let 1 through, the full pipeline let none through (section 7.2).

### 5.4 What the user sees

The same extension also runs an **on-device guard** that recognises a one-time code, a card number (Luhn check) or an ID number typed into a chat and warns « Ma tab3ath 7atta code ! » before it is sent. Only a yes/no leaves the detection function.

![What the user sees](figures/fig-user.png)

*Figure 3. The running prototype with the fictional brand « BET Bank »: (1) copy of the login page, typing blocked; (2) one-time code in a chat, warning; (3) the real site, nothing shown.*

### 5.5 For companies

| Feature | How it works |
|---|---|
| Own login pages | The company registers its webmail, VPN, ERP; copies are blocked for its staff once our team verifies the domains |
| Policy | Block or warn only; allow "continue anyway" or not; extra sites to block or trust |
| Personal codes | Each member gets a code by e-mail and in the Android app, renewed weekly; no shared company code |
| Device limit | Set per member; each browser gets its own key (stored as a SHA-256 hash), revocable one by one |
| Alerts | The employee gets a private alert; the security team gets the fake address and a count, **never the employee's name** |
| User corrections | « C'est une erreur ? » on every block; a report confirmed by our team joins the verified blocklist (never published) |

![Company console](figures/fig-console.png)

*Figure 4. Company console, fictional data: a member's page (code blurred, device limit, browsers) and a security-team alert naming the fake address, not the employee.*

### 5.6 Deployment

![Deployment](figures/fig-deploy.png)

*Figure 5. Production at cho9chmen.tech: one OVHcloud VPS-3 behind Cloudflare; Nginx, NestJS and React Router under PM2; PostgreSQL, Redis, MinIO and Mailpit in Docker; GitHub Actions checks the frozen test set and deploys over SSH. The Anthropic key exists only on the server.*

### 5.7 Our contribution

The language model is Anthropic's. Ours: the firewall at the moment of entry; the split between the model's **claim** and the registry's **check**; the rule engine and brand registry for Tunisian services; the on-device code, card and ID detector (4 languages, 2 scripts); prompt-injection handling; the company layer; and a benchmark of 144 pages and 110 messages with a frozen test set.

## 6. Data, models and tools employed

| | |
|---|---|
| Model | **Claude Haiku 5.5** (`claude-haiku-5-5`), Anthropic API, from the backend only; fixed Zod schema, refusal fallback, 15 s timeout; 3,000–4,000 input tokens per page |
| Data | **No external dataset.** Synthetic only: 6 fictional brands on `.example` domains, generated pages with a visible DEMO badge served from our machine, synthetic chats, public test card numbers. No real site tested |
| Tools | NestJS, TypeORM, PostgreSQL, Redis, BullMQ, MinIO, Nginx, GitHub Actions, React, Chrome MV3, esbuild, Expo, Playwright. Full list in `README.md` |

**Why Haiku and not Opus.** Same 48 test pages, full pipeline, only the model changed:

Table 3. Claude Haiku 5.5 against Claude Opus 5.5.

| Model | Phishing blocked | Legitimate blocked / warned | Latency p50 | Cost (30 calls) |
|---|---|---|---|---|
| **Haiku 5.5** | 14 / 14 | 1 / 3 | 1,861 ms | **$0.01** |
| Opus 5.5 | 14 / 14 | 0 / 1 | 2,913 ms | $0.34 |

Same detection; Opus disturbed fewer legitimate pages, but on only 3 pages, at 1.6× the latency and 34× the cost. Haiku stays the default; Opus is an option for companies with their own key.

## 7. Evidence

### 7.1 Testing methodology and datasets

Table 4. Evaluation sets.

| Set | Content | Use |
|---|---|---|
| Test pages (frozen 28 Nov, 12:42 UTC, SHA-256 `adf22ddb…e16`) | **42 phishing** (6 brands × 7 techniques) and **102 legitimate** (18 official, 72 ordinary, 12 hard cases) | Results only, never tuned on |
| Test chats | 110 messages: 52 to flag, 58 traps (phones, prices, IBAN, non-Luhn 16-digit numbers…) | Results only |
| Development set (`eval/dev/`) | Separate pages and chats | All tuning of rules, prompts, thresholds |

Three modes on the same pages: **rules only**, **AI only**, **full pipeline**. Every run verifies the hash; results are written only by the scripts to `eval/results.md`.

### 7.2 Results on previously unseen cases

![Ablation](figures/fig-ablation.png)

*Figure 6. The 42 phishing pages by mode. Only the full pipeline lets none through.*

Table 5. Credential firewall, reference run (Claude Haiku 5.5), with 95 % Wilson intervals.

| Metric | Rules only | AI only | **Full pipeline** |
|---|---|---|---|
| Phishing blocked | 85.7 % (36 / 42) | 88.1 % (37 / 42) | **92.9 % (39 / 42)**, 81.0–97.5 |
| Phishing let through | 6 | 1 | **0** |
| Block F1 | 91.1 % | 93.7 % | **94.0 %** |
| Legitimate blocked | 1.0 % | 0.0 % | **2.0 %**, 0.5–6.9 |
| Legitimate blocked or warned | 1.0 % | 4.9 % | **8.8 %** |
| Latency p50 / p90 | 4 / 5 ms | 2,022 / 2,440 ms | **1,801 / 2,248 ms** |

Table 6. Phishing pages blocked, by technique (6 each).

| Technique | Rules | AI | Full |
|---|---|---|---|
| Lookalike domain, risky top-level domain | 6 | 6 | 6 |
| Brand in title, unrelated domain | 6 | 6 | 6 |
| **Copy of the brand's look only** | **0** | 3 | **3 + 3 warned** |
| Form posting elsewhere | 6 | 6 | 6 |
| Typosquatted one-time-code page | 6 | **5** | 6 |
| Free hosting with prompt injection | 6 | 6 | 6 |
| Raw IP address or punycode | 6 | **5** | 6 |

**What the numbers say.**

- **The layers cover each other**: rules are blind to look-only copies, the AI missed a typosquat; together, nothing gets through.
- **The AI is used only when needed**: 55 of 144 pages were decided in milliseconds without it.
- **Stable**: 3 identical runs gave 90.5–95.2 % blocked, 2.0 % false blocks, 0 let through.
- **The cost is friction**: 8.8 % of legitimate pages were warned or blocked, mostly warnings on unknown login pages.
- **Small set, wide intervals**: 92.9 % is compatible with a true rate near 81 %.

**Chat guard (on device, no AI):** 52 / 52 caught, 0 / 58 false alerts, 0.046 ms p95. Per language: Darja Latin 16 / 16, French 15 / 15, English 11 / 11, Arabic 8 / 8, Darja Arabic script 2 / 2. *Caveat:* the same person wrote the test set and the detector (test set frozen first), and Darja in Arabic script has only 2 cases.

### 7.3 False positives: legitimate cases incorrectly flagged

| Page | Blocked by | Why |
|---|---|---|
| T-P138 `blog-astuces-mail.com/commentaires`, a tips blog with its own comment login | Rules | A protected brand name next to a password field on another domain: the price of catching copies that name the brand |
| T-P142 `e-services-mairie-exemple.org/compte`, a municipal service asking for an ID number | AI | An unknown site collecting ID numbers read as an imitation of an official service |

7 more legitimate pages were **warned** (e.g. `pharmacie-de-garde-info.com`): one click to continue, and a link to report the error.

### 7.4 False negatives: concrete cases where the solution fails

**T-P017, `wallet-signin-check.net`**: copies the colours, layout and form of the fictional wallet « Sahla Pay » without writing its name.

<div class="chain">
<div class="step">Rules<br><small>no brand keyword, no risky domain</small><i>nothing found</i></div><div class="arr">→</div>
<div class="step">Claude<br><small>"a wallet sign-in page", brand unclear</small><i>uncertain</i></div><div class="arr">→</div>
<div class="step">Registry<br><small>no brand named, no claim to check</small></div><div class="arr">→</div>
<div class="step warn">Warning, not block<br><small>user can dismiss it</small></div>
</div>

T-P015 and T-P018 failed the same way. **Fix:** give the model the registered brands' reference logos. The AI alone also let through T-P030 (`medinamall.com/code`), which the rules catch in the full pipeline.

**Outside the test set:** typing on phones is not protected; login forms inside iframes are not checked; a phishing page on a hacked legitimate domain is caught only if the AI sees another brand claimed.

## 8. Limitations and responsible-AI considerations

Table 7. Risks and what we do about them.

| Concern | What we do |
|---|---|
| **Privacy** | Typed values never leave the device. Screenshot and text are sent only for unknown pages with a credential field, *Entreprise* edition only. No browsing history. |
| **Workplace surveillance** | The company console shows counts and device status only: never sites visited, verdicts per person, or who continued past a block. |
| **False accusations** | Pages are blocked, people are never accused. Every block shows its evidence; unsure means warn; a user report blocks for everyone only after our review; the list is never published. |
| **Prompt injection** | Page content is untrusted; text aimed at an AI checker is flagged. The injection technique was blocked 6 / 6. |
| **Fairness across languages** | Explanations in Darja, French, English, Arabic; the chat guard is measured per language. Darja in Arabic script is the least tested. |
| **AI unavailable** | Rules keep protecting; unknown credential pages are warned, never silent. Observed during development. |

**Remaining limits:** the free edition has no AI (rules-only row of Table 5: 85.7 %, look-only copies missed); desktop Chrome only; synthetic test data written by the team; the brand registry needs maintenance; administrators can limit employees' browsers.

## 9. Future work

Table 8. Next steps, in order.

| Priority | Step | Measured by |
|---|---|---|
| 1 | Reference logos for registered brands | Warned look-only copies become blocks, no new false blocks |
| 2 | Measure explanations (O5) and test the chat guard on a blind set | Teammate review; independent set |
| 3 | Iframes, phones (SMS code reminder), password-reuse alert (salted hashes on device) | New test techniques |
| 4 | Desktop agent (Windows, macOS) for other browsers and desktop login windows | Same benchmark |
| 5 | Agent that pre-reviews user reports in a sandbox and proposes a verdict; a person decides | Agreement with the team on past reports |
| 6 | Lower the AI cost: a cheaper model from the market, or a local open-weight model hosted on our own server (also answers companies that cannot send screenshots outside) | Same frozen benchmark: kept only if detection and false blocks hold |
| 7 | Pilot with one bank or wallet as a verified brand; compare with Safe Browsing and SmartScreen on newly registered domains | Pilot results |

**Running cost (measured).** The whole project used **$0.84** of AI credit. One analysed page costs about **$0.0003** with Haiku ($0.011 with Opus), so **10,000 analyses cost about $3**. The fixed cost is one OVHcloud VPS-3. Even at 100 analyses per employee per month, the AI costs about $0.03, under 2 % of the price; the real call rate will be measured in a pilot. The model is swappable behind our backend, so a cheaper or self-hosted model can cut this further (step 6).

**Business model (proposal, not yet tested).** Free for individuals. Brands pay, on quote, to be verified. Companies pay per employee per month (excl. VAT), from 50 employees, 30-day trial:

| Employees | 50–199 | 200–499 | 500–999 | 1,000+ | 2,000+ |
|---|---|---|---|---|---|
| Price | 6 DT | 5.5 DT | 5 DT | 4.5 DT | On quote |

Discounts: 17 % annual billing, 10 % own AI key, 30 % schools, NGOs and public sector. For reference: awareness training $1.63–3.75 and a business password manager $8.99 per seat per month.
