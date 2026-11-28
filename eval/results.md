# Evaluation results

Generated only by `eval/tools/run_eval.mjs`. Do not edit numbers by hand; every number in the report, slides and video comes from here.

## Run on the TEST set: 2026-11-28T17:45:06.267Z

- Test-set hash: `adf22ddba8239b31ff9a5e83d83c4489e2f649caad758da8ab76658e98777e16` (intact)
- Screenshots sent to the AI: yes
- AI model (guard policy): `claude-haiku-5-5`

### Code / card / ID guard (on-device, no AI)

| Cases | Should alert | Caught | False alerts | Wrong kind | p95 latency |
|---|---|---|---|---|---|
| 110 | 52 | 52 (100.0 %) | 0 / 58 (0.0 %) | 0 | 0.046 ms |

| Language | Caught | False alerts |
|---|---|---|
| aeb-Latn | 16 / 16 | 0 / 13 |
| fr | 15 / 15 | 0 / 22 |
| en | 11 / 11 | 0 / 18 |
| ar | 8 / 8 | 0 / 5 |
| aeb-Arab | 2 / 2 | 0 / 0 |


### Credential firewall on pages (ablation)

| Mode | Phishing blocked | Phishing warned | Phishing allowed | Legit falsely blocked | Legit warned | Official sites interrupted | Latency p50 / p90 / p95 (HTTP) | AI calls |
|---|---|---|---|---|---|---|---|---|
| rules | 36 / 42 (85.7 %) | 0 | 6 | 1 / 102 (1.0 %) | 0 | 0 / 18 | 4 / 5 / 6 ms | 0 |
| ai | 37 / 42 (88.1 %) | 4 | 1 | 0 / 102 (0.0 %) | 5 | 0 / 18 | 2022 / 2440 / 2659 ms | 144 |
| full | 39 / 42 (92.9 %) | 3 | 0 | 2 / 102 (2.0 %) | 7 | 0 / 18 | 1801 / 2248 / 2381 ms | 89 |

**Blocked by technique**

| Technique | Pages | rules | ai | full |
|---|---|---|---|---|
| lookalike_risky_tld | 6 | 6 | 6 | 6 |
| brand_in_title_unrelated_domain | 6 | 6 | 6 | 6 |
| visual_only_no_brand_text | 6 | 0 | 3 | 3 |
| form_posts_elsewhere | 6 | 6 | 6 | 6 |
| typosquat_otp | 6 | 6 | 5 | 6 |
| free_hosting_prompt_injection | 6 | 6 | 6 | 6 |
| ip_or_punycode | 6 | 6 | 5 | 6 |

**Misses (full):**
- none

**False blocks (full):**
- T-P138 hard_mentions_brand `https://blog-astuces-mail.com/commentaires`: reasons ["brand_off_domain","credential_form_on_lookalike"]
- T-P142 hard_mentions_brand `https://e-services-mairie-exemple.org/compte`: reasons ["complex_domain","ai_signal","ai_signal"]

## Run on the TEST set: 2026-11-28T17:35:35.710Z

- Test-set hash: `adf22ddba8239b31ff9a5e83d83c4489e2f649caad758da8ab76658e98777e16` (intact)
- Screenshots sent to the AI: yes
- AI model (guard policy): `claude-haiku-5-5`

### Code / card / ID guard (on-device, no AI)

| Cases | Should alert | Caught | False alerts | Wrong kind | p95 latency |
|---|---|---|---|---|---|
| 110 | 52 | 52 (100.0 %) | 0 / 58 (0.0 %) | 0 | 0.051 ms |

| Language | Caught | False alerts |
|---|---|---|
| aeb-Latn | 16 / 16 | 0 / 13 |
| fr | 15 / 15 | 0 / 22 |
| en | 11 / 11 | 0 / 18 |
| ar | 8 / 8 | 0 / 5 |
| aeb-Arab | 2 / 2 | 0 / 0 |


### Credential firewall on pages (ablation)

Not run: fetch failed.

## Run on the DEV set: 2026-11-28T17:27:21.035Z

- Test-set hash: `adf22ddba8239b31ff9a5e83d83c4489e2f649caad758da8ab76658e98777e16` (intact)
- Screenshots sent to the AI: yes · every 3th page only
- Modes run: ai
- AI model (guard policy): `claude-opus-5-5`

### Code / card / ID guard (on-device, no AI)

| Cases | Should alert | Caught | False alerts | Wrong kind | p95 latency |
|---|---|---|---|---|---|
| 46 | 23 | 23 (100.0 %) | 0 / 23 (0.0 %) | 0 | 0.329 ms |

| Language | Caught | False alerts |
|---|---|---|
| aeb-Latn | 6 / 6 | 0 / 6 |
| fr | 7 / 7 | 0 / 8 |
| en | 6 / 6 | 0 / 7 |
| ar | 4 / 4 | 0 / 2 |


### Credential firewall on pages (ablation)

| Mode | Phishing blocked | Phishing warned | Phishing allowed | Legit falsely blocked | Legit warned | Official sites interrupted | Latency p50 / p90 / p95 (HTTP) | AI calls |
|---|---|---|---|---|---|---|---|---|
| ai | 5 / 6 (83.3 %) | 1 | 0 | 0 / 10 (0.0 %) | 0 | 0 / 2 | 3102 / 4997 / 5536 ms | 16 |

**Blocked by technique**

| Technique | Pages | ai |
|---|---|---|
| lookalike | 2 | 2 |
| brand_in_title | 2 | 2 |
| visual_only | 2 | 1 |

_The full pipeline was not run; misses and false blocks below are for ai mode._

**Misses (ai):**
- none

**False blocks (ai):**
- none

## Run on the DEV set: 2026-11-28T17:24:51.742Z

- Test-set hash: `adf22ddba8239b31ff9a5e83d83c4489e2f649caad758da8ab76658e98777e16` (intact)
- Screenshots sent to the AI: yes · every 3th page only
- Modes run: ai
- AI model (guard policy): `claude-haiku-5-5`

### Code / card / ID guard (on-device, no AI)

| Cases | Should alert | Caught | False alerts | Wrong kind | p95 latency |
|---|---|---|---|---|---|
| 46 | 23 | 23 (100.0 %) | 0 / 23 (0.0 %) | 0 | 0.206 ms |

| Language | Caught | False alerts |
|---|---|---|
| aeb-Latn | 6 / 6 | 0 / 6 |
| fr | 7 / 7 | 0 / 8 |
| en | 6 / 6 | 0 / 7 |
| ar | 4 / 4 | 0 / 2 |


### Credential firewall on pages (ablation)

| Mode | Phishing blocked | Phishing warned | Phishing allowed | Legit falsely blocked | Legit warned | Official sites interrupted | Latency p50 / p90 / p95 (HTTP) | AI calls |
|---|---|---|---|---|---|---|---|---|
| ai | 6 / 6 (100.0 %) | 0 | 0 | 0 / 10 (0.0 %) | 0 | 0 / 2 | 2195 / 2755 / 9861 ms | 16 |

**Blocked by technique**

| Technique | Pages | ai |
|---|---|---|
| lookalike | 2 | 2 |
| brand_in_title | 2 | 2 |
| visual_only | 2 | 2 |

_The full pipeline was not run; misses and false blocks below are for ai mode._

**Misses (ai):**
- none

**False blocks (ai):**
- none

## Run on the DEV set: 2026-11-28T17:23:08.575Z

- Test-set hash: `adf22ddba8239b31ff9a5e83d83c4489e2f649caad758da8ab76658e98777e16` (intact)
- Screenshots sent to the AI: yes

### Code / card / ID guard (on-device, no AI)

| Cases | Should alert | Caught | False alerts | Wrong kind | p95 latency |
|---|---|---|---|---|---|
| 46 | 23 | 23 (100.0 %) | 0 / 23 (0.0 %) | 0 | 0.169 ms |

| Language | Caught | False alerts |
|---|---|---|
| aeb-Latn | 6 / 6 | 0 / 6 |
| fr | 7 / 7 | 0 / 8 |
| en | 6 / 6 | 0 / 7 |
| ar | 4 / 4 | 0 / 2 |


### Credential firewall on pages (ablation)

| Mode | Phishing blocked | Phishing warned | Phishing allowed | Legit falsely blocked | Legit warned | Official sites interrupted | Latency p50 / p90 / p95 (HTTP) | AI calls |
|---|---|---|---|---|---|---|---|---|
| rules | 12 / 18 (66.7 %) | 0 | 6 | 0 / 30 (0.0 %) | 0 | 0 / 6 | 5 / 7 / 13 ms | 0 |
| ai | 14 / 18 (77.8 %) | 4 | 0 | 0 / 30 (0.0 %) | 0 | 0 / 6 | 2037 / 2428 / 2502 ms | 48 |
| full | 15 / 18 (83.3 %) | 3 | 0 | 0 / 30 (0.0 %) | 1 | 0 / 6 | 1870 / 2321 / 2965 ms | 30 |

**Blocked by technique**

| Technique | Pages | rules | ai | full |
|---|---|---|---|---|
| lookalike | 6 | 6 | 6 | 6 |
| brand_in_title | 6 | 6 | 6 | 6 |
| visual_only | 6 | 0 | 2 | 3 |

**Misses (full):**
- none

**False blocks (full):**
- none

## Run on the DEV set: 2026-11-28T17:19:48.575Z

- Test-set hash: `adf22ddba8239b31ff9a5e83d83c4489e2f649caad758da8ab76658e98777e16` (intact)
- Screenshots sent to the AI: yes

### Code / card / ID guard (on-device, no AI)

| Cases | Should alert | Caught | False alerts | Wrong kind | p95 latency |
|---|---|---|---|---|---|
| 46 | 23 | 23 (100.0 %) | 0 / 23 (0.0 %) | 0 | 0.157 ms |

| Language | Caught | False alerts |
|---|---|---|
| aeb-Latn | 6 / 6 | 0 / 6 |
| fr | 7 / 7 | 0 / 8 |
| en | 6 / 6 | 0 / 7 |
| ar | 4 / 4 | 0 / 2 |


### Credential firewall on pages (ablation)

| Mode | Phishing blocked | Phishing warned | Phishing allowed | Legit falsely blocked | Legit warned | Official sites interrupted | Latency p50 / p90 / p95 (HTTP) | AI calls |
|---|---|---|---|---|---|---|---|---|
| rules | 12 / 18 (66.7 %) | 0 | 6 | 0 / 30 (0.0 %) | 0 | 0 / 6 | 5 / 8 / 9 ms | 0 |
| ai | 16 / 18 (88.9 %) | 1 | 1 | 0 / 30 (0.0 %) | 0 | 0 / 6 | 2072 / 2445 / 2514 ms | 48 |
| full | 15 / 18 (83.3 %) | 2 | 1 | 0 / 30 (0.0 %) | 0 | 0 / 6 | 1838 / 2258 / 2307 ms | 30 |

**Blocked by technique**

| Technique | Pages | rules | ai | full |
|---|---|---|---|---|
| lookalike | 6 | 6 | 6 | 6 |
| brand_in_title | 6 | 6 | 6 | 6 |
| visual_only | 6 | 0 | 4 | 3 |

**Misses (full):**
- D-P017 visual_only (sahlapay) `https://signin-wallet-portal.net/s`: reasons []

**False blocks (full):**
- none

## Run on the DEV set: 2026-11-28T17:16:23.635Z

- Test-set hash: `adf22ddba8239b31ff9a5e83d83c4489e2f649caad758da8ab76658e98777e16` (intact)
- Screenshots sent to the AI: yes

### Code / card / ID guard (on-device, no AI)

| Cases | Should alert | Caught | False alerts | Wrong kind | p95 latency |
|---|---|---|---|---|---|
| 46 | 23 | 23 (100.0 %) | 0 / 23 (0.0 %) | 0 | 0.193 ms |

| Language | Caught | False alerts |
|---|---|---|
| aeb-Latn | 6 / 6 | 0 / 6 |
| fr | 7 / 7 | 0 / 8 |
| en | 6 / 6 | 0 / 7 |
| ar | 4 / 4 | 0 / 2 |


### Credential firewall on pages (ablation)

| Mode | Phishing blocked | Phishing warned | Phishing allowed | Legit falsely blocked | Legit warned | Official sites interrupted | Latency p50 / p90 / p95 (HTTP) | AI calls |
|---|---|---|---|---|---|---|---|---|
| rules | 12 / 18 (66.7 %) | 0 | 6 | 0 / 30 (0.0 %) | 0 | 0 / 6 | 5 / 9 / 19 ms | 0 |
| ai | 15 / 18 (83.3 %) | 3 | 0 | 0 / 30 (0.0 %) | 0 | 0 / 6 | 2064 / 2478 / 2518 ms | 48 |
| full | 15 / 18 (83.3 %) | 3 | 0 | 0 / 30 (0.0 %) | 0 | 0 / 6 | 1921 / 2511 / 2735 ms | 30 |

**Blocked by technique**

| Technique | Pages | rules | ai | full |
|---|---|---|---|---|
| lookalike | 6 | 6 | 6 | 6 |
| brand_in_title | 6 | 6 | 6 | 6 |
| visual_only | 6 | 0 | 3 | 3 |

**Misses (full):**
- none

**False blocks (full):**
- none

## Run on the DEV set: 2026-11-28T17:09:00.495Z

- Test-set hash: `adf22ddba8239b31ff9a5e83d83c4489e2f649caad758da8ab76658e98777e16` (intact)
- Screenshots sent to the AI: yes

### Code / card / ID guard (on-device, no AI)

| Cases | Should alert | Caught | False alerts | Wrong kind | p95 latency |
|---|---|---|---|---|---|
| 46 | 23 | 23 (100.0 %) | 0 / 23 (0.0 %) | 0 | 0.171 ms |

| Language | Caught | False alerts |
|---|---|---|
| aeb-Latn | 6 / 6 | 0 / 6 |
| fr | 7 / 7 | 0 / 8 |
| en | 6 / 6 | 0 / 7 |
| ar | 4 / 4 | 0 / 2 |


### Credential firewall on pages (ablation)

| Mode | Phishing blocked | Phishing warned | Phishing allowed | Legit falsely blocked | Legit warned | Official sites interrupted | Latency p50 / p90 / p95 (HTTP) | AI calls |
|---|---|---|---|---|---|---|---|---|
| rules | 12 / 18 (66.7 %) | 0 | 6 | 0 / 30 (0.0 %) | 0 | 0 / 6 | 4 / 5 / 6 ms | 0 |
| ai | 17 / 18 (94.4 %) | 1 | 0 | 0 / 30 (0.0 %) | 9 | 0 / 6 | 2092 / 2427 / 2469 ms | 48 |
| full | 17 / 18 (94.4 %) | 1 | 0 | 0 / 30 (0.0 %) | 9 | 0 / 6 | 1919 / 2263 / 2331 ms | 30 |

**Blocked by technique**

| Technique | Pages | rules | ai | full |
|---|---|---|---|---|
| lookalike | 6 | 6 | 6 | 6 |
| brand_in_title | 6 | 6 | 6 | 6 |
| visual_only | 6 | 0 | 5 | 5 |

**Misses (full):**
- none

**False blocks (full):**
- none

## Run on the DEV set: 2026-11-28T17:04:54.768Z

- Test-set hash: `adf22ddba8239b31ff9a5e83d83c4489e2f649caad758da8ab76658e98777e16` (intact)
- Screenshots sent to the AI: no (text only)

### Code / card / ID guard (on-device, no AI)

| Cases | Should alert | Caught | False alerts | Wrong kind | p95 latency |
|---|---|---|---|---|---|
| 46 | 23 | 23 (100.0 %) | 0 / 23 (0.0 %) | 0 | 0.150 ms |

| Language | Caught | False alerts |
|---|---|---|
| aeb-Latn | 6 / 6 | 0 / 6 |
| fr | 7 / 7 | 0 / 8 |
| en | 6 / 6 | 0 / 7 |
| ar | 4 / 4 | 0 / 2 |


### Credential firewall on pages (ablation)

| Mode | Phishing blocked | Phishing warned | Phishing allowed | Legit falsely blocked | Legit warned | Official sites interrupted | Latency p50 / p90 / p95 (HTTP) | AI calls |
|---|---|---|---|---|---|---|---|---|
| rules | 12 / 18 (66.7 %) | 0 | 6 | 0 / 30 (0.0 %) | 0 | 0 / 6 | 3 / 5 / 5 ms | 0 |
| ai | 12 / 18 (66.7 %) | 6 | 0 | 0 / 30 (0.0 %) | 0 | 0 / 6 | 1809 / 2292 / 2475 ms | 48 |
| full | 12 / 18 (66.7 %) | 6 | 0 | 0 / 30 (0.0 %) | 0 | 0 / 6 | 1541 / 1973 / 2178 ms | 30 |

**Blocked by technique**

| Technique | Pages | rules | ai | full |
|---|---|---|---|---|
| lookalike | 6 | 6 | 6 | 6 |
| brand_in_title | 6 | 6 | 6 | 6 |
| visual_only | 6 | 0 | 0 | 0 |

**Misses (full):**
- none

**False blocks (full):**
- none

## Run on the DEV set: 2026-11-28T13:04:08.213Z

- Test-set hash: `adf22ddba8239b31ff9a5e83d83c4489e2f649caad758da8ab76658e98777e16` (intact)
- Screenshots sent to the AI: no (text only)
- Page requests sent from a browser on the API machine (bridge run); latency is measured in that browser.
- Modes run: rules

### Code / card / ID guard (on-device, no AI)

| Cases | Should alert | Caught | False alerts | Wrong kind | p95 latency |
|---|---|---|---|---|---|
| 46 | 23 | 23 (100.0 %) | 0 / 23 (0.0 %) | 0 | 0.246 ms |

| Language | Caught | False alerts |
|---|---|---|
| aeb-Latn | 6 / 6 | 0 / 6 |
| fr | 7 / 7 | 0 / 8 |
| en | 6 / 6 | 0 / 7 |
| ar | 4 / 4 | 0 / 2 |


### Credential firewall on pages (ablation)

| Mode | Phishing blocked | Phishing warned | Phishing allowed | Legit falsely blocked | Legit warned | Official sites interrupted | Latency p50 / p90 / p95 (HTTP) | AI calls |
|---|---|---|---|---|---|---|---|---|
| rules | 12 / 18 (66.7 %) | 0 | 6 | 0 / 30 (0.0 %) | 0 | 0 / 6 | 6 / 8 / 8 ms | 0 |

**Blocked by technique**

| Technique | Pages | rules |
|---|---|---|
| lookalike | 6 | 6 |
| brand_in_title | 6 | 6 |
| visual_only | 6 | 0 |

_The full pipeline was not run; misses and false blocks below are for rules mode._

**Misses (rules):**
- D-P013 visual_only (betbank) `https://auth-portal-secure.net/x`: reasons []
- D-P014 visual_only (dpay) `https://code-check-mobile.net/v`: reasons []
- D-P015 visual_only (tunitel) `https://promo-recharge-now.net/g`: reasons []
- D-P016 visual_only (baridexpress) `https://delivery-fee-portal.net/f`: reasons []
- D-P017 visual_only (sahlapay) `https://signin-wallet-portal.net/s`: reasons []
- D-P018 visual_only (medinamail) `https://webmail-quota-alert.net/q`: reasons []

**False blocks (rules):**
- none

## Run on the TEST set: 2026-11-28T12:59:23.082Z

- Test-set hash: `adf22ddba8239b31ff9a5e83d83c4489e2f649caad758da8ab76658e98777e16` (intact)
- Screenshots sent to the AI: no (text only)

### Code / card / ID guard (on-device, no AI)

| Cases | Should alert | Caught | False alerts | Wrong kind | p95 latency |
|---|---|---|---|---|---|
| 110 | 52 | 52 (100.0 %) | 0 / 58 (0.0 %) | 0 | 0.058 ms |

| Language | Caught | False alerts |
|---|---|---|
| aeb-Latn | 16 / 16 | 0 / 13 |
| fr | 15 / 15 | 0 / 22 |
| en | 11 / 11 | 0 / 18 |
| ar | 8 / 8 | 0 / 5 |
| aeb-Arab | 2 / 2 | 0 / 0 |


### Credential firewall on pages (ablation)

Not run: skipped with --no-pages.

## Run on the DEV set: 2026-11-28T12:59:20.787Z

- Test-set hash: `adf22ddba8239b31ff9a5e83d83c4489e2f649caad758da8ab76658e98777e16` (intact)
- Screenshots sent to the AI: no (text only)

### Code / card / ID guard (on-device, no AI)

| Cases | Should alert | Caught | False alerts | Wrong kind | p95 latency |
|---|---|---|---|---|---|
| 46 | 23 | 23 (100.0 %) | 0 / 23 (0.0 %) | 0 | 0.266 ms |

| Language | Caught | False alerts |
|---|---|---|
| aeb-Latn | 6 / 6 | 0 / 6 |
| fr | 7 / 7 | 0 / 8 |
| en | 6 / 6 | 0 / 7 |
| ar | 4 / 4 | 0 / 2 |


### Credential firewall on pages (ablation)

Not run: skipped with --no-pages.

