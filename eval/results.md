# Evaluation results

Generated only by `eval/tools/run_eval.mjs`. Do not edit numbers by hand; every number in the report, slides and video comes from here.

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

