# Typography

Source of truth: the `--text-*` tokens in `frontend/app/app.css`. Each class sets **size, line height, letter spacing, weight and family together**. Use the class alone; don't add `font-bold`, `leading-*` or `tracking-*` on top, and don't create new text classes.

Fonts are described in [FONTS.md](FONTS.md).

## Scale

| Class | Size | Line height | Letter spacing | Weight | Font | Use |
|---|---|---|---|---|---|---|
| `text-display` | 64 px | 1.1 | −0.02em | 700 | Instrument Sans | Install-page hero, title slide |
| `text-h1` | 48 px | 1.15 | −0.01em | 700 | Instrument Sans | Page title (one per page) |
| `text-h2` | 36 px | 1.2 | −0.01em | 700 | Instrument Sans | Section title, slide title |
| `text-h3` | 28 px | 1.25 | — | 600 | Instrument Sans | Subsection title |
| `text-title` | 24 px | 1.3 | — | 600 | Instrument Sans | Block-screen headline ("Rod belek!"), dialog titles |
| `text-h4` | 22 px | 1.3 | — | 600 | Instrument Sans | Card title |
| `text-body-lg` | 18 px | 1.6 | — | 400 | Inter | Intro paragraph, block-screen explanation |
| `text-body` | 16 px | 1.55 | — | 400 | Inter | Default text (set on `body`) |
| `text-button` | 16 px | 1 | +0.01em | 600 | Instrument Sans | Buttons |
| `text-body-sm` | 14 px | 1.5 | — | 400 | Inter | Secondary text, evidence list, table cells |
| `text-label` | 14 px | 1.25 | — | 600 | Inter | Form labels |
| `text-overline` | 13 px | 1.4 | +0.04em | 600 | Inter | Tags: "DEMO", "BLOCKED", verdict labels (uppercase) |
| `text-caption` | 12 px | 1.4 | — | 400 | Inter | Footnotes, domain details under evidence |

`text-price` exists in `app.css` (inherited from tout-est-casa) but has no use in this project.

`h1`–`h4` elements get their matching class automatically from the base layer, so a plain `<h2>` already looks like `text-h2`.

## Hierarchy recipes

**Block screen (extension and mobile)**
```
[text-overline, red]    BLOCKED · DEMO
[text-title]            Rod belek!
[text-body-lg]          This page copies BET Bank, but betbank-verification.xyz isn't theirs.
[text-label]            Why Cho9chmen blocked it
[text-body-sm]          • Logo and colours of BET Bank
                        • The form sends your data to another site
[text-caption]          Real site: betbank.example
[text-button]           Go to the real site      Continue anyway (link, text-body-sm)
```

**Install page:** `text-display` hero → `text-body-lg` subtitle → `text-button` CTA → `text-h2` sections → `text-h4` cards with `text-body-sm`.

**Backoffice pages:** `text-h1` page title → `text-h4` card titles → `text-body-sm` tables → `text-label` forms → `text-caption` help text.

**Slides:** title `text-h2` (36 px) or larger, body text at least 24 px. If a slide needs smaller text, it has too much text.

## Writing style

- **Sentence case** everywhere ("Go to the real site", not "Go To The Real Site"). Only `text-overline` tags are uppercase.
- One `text-h1` per page; don't skip levels (h2 → h4).
- Keep block-screen explanations to **two short sentences**. Evidence goes in the bullet list.
- Domains and codes go in the normal body font, not monospace, so non-technical users can read them. Make the domain **bold** (`font-semibold`) when comparing the fake one with the real one.
- Numbers on slides and in the video come from `eval/results.md` only.

## Languages and right-to-left

- Darja in Latin script ("Rod belek!", "Ma tab3ath 7atta code!") uses the normal fonts; the digits 3, 7 and 9 are part of the words, so don't style them differently.
- **Arabic script** (Darja or MSA): set `dir="rtl"` on the container, use logical spacing classes (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`) instead of left/right, and let the Cairo fallback render the letters. Arabic needs about **+0.1 more line height**, so add `leading-[1.7]` on long Arabic paragraphs. That's the only accepted override.
- Domains, URLs and card numbers stay left-to-right inside RTL text: wrap them in `<bdi>` or `dir="ltr"`.
- The slogan « مع الشقشمان تحس بالامان » is always set in Arabic script, never transliterated.
