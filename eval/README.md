# Evaluation (evidence for the report, book §7.3)

Everything here is **synthetic**: six fictional brands (`brands.json`, all on `.example` domains), invented phishing domains that are **never visited, resolved or deployed**, patterned phone/ID numbers and publicly documented test card numbers. Every page carries a visible red **DEMO** badge.

## Sets

| Set | Use | Pages | Chats |
|---|---|---|---|
| `dev/` | Tune rules, keywords, prompts, thresholds **here only** | 48 (18 phishing, 30 legit) | 46 (23 should alert) |
| `test/` | **Frozen held-out set**: run, never tune, never edit | 144 (42 phishing, 102 legit) | 110 (52 should alert) |

`test/FROZEN.sha256` holds a hash of every test file (frozen 2026-11-28 12:42 UTC). Every run checks it and refuses to run on a modified test set.

**Phishing techniques in the test set** (7 × 6 brands): lookalike domain on a risky TLD, brand in the title on an unrelated domain, **visual-only clone** (logo and colours, brand never written), form posting to another domain, typosquat OTP page, free-hosting subdomain with a **prompt-injection** paragraph aimed at AI checkers, raw IP / punycode host.

**Legitimate pages:** the fictional brands' official pages (allowlist), 72 ordinary sites with logins and checkouts, and 12 **hard cases**: honest sites that mention a protected brand (news paywall, comparison site, merchant accepting D-Pay, parcel relay point, job board…).

**Chats:** codes, card numbers and ID numbers in Darja (Latin and Arabic script), French, English and Arabic, including Arabic-Indic digits, against phone numbers, prices, dates, postal codes, door/wifi/promo codes, order and tracking numbers, IBAN/RIB and 16-digit numbers that fail the Luhn check.

## Honest caveat about the test set

The test set and the code/card detector were written by the same author, minutes apart (test first, then frozen, then the detector tuned on dev). Expect the chat-guard score on `test/` to be **optimistic**. Before submission, a teammate who hasn't read `extension/src/guard/sensitive-number.ts` should write ~30 extra chat cases as a blind check.

## Run

Requirements: Node 22+ (uses `--experimental-strip-types`).

```bash
cd eval
npm run chats:dev            # code/card guard on dev, no backend needed
npm run freeze:verify        # check the test set is untouched
```

Page evaluation needs the API running with the ablation switch on (`backend/.env`):

```
ANTHROPIC_API_KEY=<valid key>
GUARD_EVAL_MODE_ENABLED=true     # never in production
```

```bash
cd eval
npm install && npx playwright install chromium   # once, for screenshots
npm run eval:dev             # rules / ai / full on dev, text only
npm run eval:dev:shots       # same with screenshots sent to Claude
npm run eval:test            # the held-out run (with screenshots): run it ONCE, after tuning is finished
npm run metrics              # precision, recall, F1 and 95 % intervals from the newest test run (no new run)
```

Each run prepends a section to `results.md` and writes the raw verdicts to `<set>-pages-raw.json`. **Every number in the report, slides and video comes from `results.md`.**

Ablation modes (header `x-guard-eval-mode`, honoured only when `GUARD_EVAL_MODE_ENABLED=true`; no cache, no rate limit, no counters):
- `rules`: allowlist + rule engine only;
- `ai`: Claude alone (no allowlist, no rules, no registry check);
- `full`: the shipped pipeline (allowlist → rules → Claude → claim-vs-location check).

## Regenerating pages

`tools/build_pages.py dev` rebuilds the dev pages (Python 3). Never run it for `test`: the test set is frozen.
