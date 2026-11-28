# Cho9chmen brand kit

Everything a teammate needs for slides, the video, Figma, the extension and the mobile app.

| Guide | What's in it |
|---|---|
| [COLORS.md](COLORS.md) | 60-30-10 rule, tokens, verdict colours, screen recipes, full scales, contrast |
| [FONTS.md](FONTS.md) | Families, weights, files, how to load them in web, extension and mobile, licences |
| [TYPOGRAPHY.md](TYPOGRAPHY.md) | Type scale, hierarchy recipes, writing style, Arabic and RTL |
**Don't redraw or recolour the logo: use these files.** The colour and type rules are the same ones the code follows (root `CLAUDE.md` → Design, `frontend/app/app.css`).

![Logo overview](logo-overview.png)

## Folder

```
docs/brand/
├── README.md               this guide (start here)
├── COLORS.md / FONTS.md / TYPOGRAPHY.md   detailed guides
├── logo-overview.png       all logo versions on one sheet
├── logo/
│   ├── svg/                master files (use these whenever the tool accepts SVG)
│   │   ├── cho9chmen-lockup.svg         shield + name, on light backgrounds
│   │   ├── cho9chmen-lockup-white.svg   shield + name, on navy / dark
│   │   ├── cho9chmen-mark.svg           shield only, on light
│   │   ├── cho9chmen-mark-white.svg     shield only, on navy / dark
│   │   └── cho9chmen-app-icon.svg       square app icon (navy background)
│   ├── png/                exports for slides, video, docs (600 / 1200 / 2400 px wide)
│   └── extension-icons/    icon-16/32/48/128.png for the Chrome extension manifest
├── colors/
│   ├── palette.png / palette.svg   swatch sheet
│   └── palette.json                names, CSS tokens and hex values
└── fonts/
    ├── InstrumentSans-*.ttf        headings (install for Figma / slides)
    └── inter-latin-wght-normal.woff2  body text (web build; install Inter from Google Fonts for Figma)
```

## Logo

**Idea:** a shield (protection) around the **9** of Cho**9**chmen. The bowl of the 9 is cut as a keyhole: your identity stays locked.

| Use | File |
|---|---|
| Light background (white, `#F7F6F4`) | `cho9chmen-lockup.svg` or `cho9chmen-mark.svg` |
| Navy or dark background, block-screen backdrop | `cho9chmen-lockup-white.svg` or `cho9chmen-mark-white.svg` |
| Favicon, extension toolbar, small spaces | the mark alone |
| Android icon, store listings | `cho9chmen-app-icon.svg` |
| Inside the web app | the React component `<Logo />` from `@/components/ui` (`variant`: lockup, icon, wordmark; `theme`: default, white) |

- **Clear space:** keep empty space around the logo at least the height of the 9's round bowl.
- **Minimum size:** mark 16 px; lockup 120 px wide. Below that, use the mark only.
- **The 9 is always orange `#F58219`**, on both light and dark versions.

**Don't:**
- stretch, rotate, outline or add shadows, gradients or glows;
- recolour the shield (navy or white only) or the 9;
- put the navy mark on navy, or the logo on a busy photo;
- retype "Cho9chmen" in another font: the lockup SVGs already contain the outlined text;
- add a fingerprint, arcs or other decoration around the shield.

## Colours: the 60-30-10 rule

![Palette](colors/palette.png)

| Share | Role | Colours |
|---|---|---|
| **60 %** | Neutral surfaces | `#FFFFFF`, `#F7F6F4`, borders `#E0DED9` / `#EEEDEA` |
| **30 %** | Navy: brand and trust (headers, primary buttons, backdrops) | `#0D2853`, hover `#0B2148` |
| **10 %** | Orange accent: Cho9chmen, the one main call to action | fill `#F58219`; **orange text `#E06E0D`** |

**Verdict colours** replace orange on verdict screens (never put orange next to red):

| State | Colour | Soft background |
|---|---|---|
| Allow / safe | `#2EA84A` | `#E7F6EE` |
| Checking / warning | `#F1A92B` | `#FEF4E6` |
| Block | `#E5484D` | `#FDECEC` |
| Info | `#2E5793` | `#EAEEF4` |

**Text:** `#050E1F` main, `#66635C` secondary, `#A8A49B` muted (captions only).

**Contrast:** never write orange text in `#F58219` on white (only ~2.7:1). Use `#E06E0D`, or white text on an orange button. Check WCAG AA on every screen, especially the block screen.

**Block screen:** navy backdrop, white card, red header strip and danger text. "Go to the real site" is a navy button; "Continue anyway" is a plain text link.

## Typography

| Role | Font | Weights | Where to get it |
|---|---|---|---|
| Headings, buttons, logo, slide titles | **Instrument Sans** | 400 · 600 · 700 | `fonts/InstrumentSans-*.ttf` (install by double-clicking) |
| Body, labels, captions, tags | **Inter** | 400 · 600 · 700 | Google Fonts "Inter" for Figma/slides; the web app uses `@fontsource-variable/inter` |
| Arabic script | **Cairo** | 400 · 600 · 700 | Google Fonts "Cairo" (not bundled in the code yet); right-to-left layout |

Use only weights 400, 600 and 700.

| Style | Size / line height | Weight | Font | Use |
|---|---|---|---|---|
| Display | 64 / 1.1, −0.02em | 700 | Instrument Sans | Install-page hero, title slide |
| H1 | 48 / 1.15 | 700 | Instrument Sans | Page title |
| H2 | 36 / 1.2 | 700 | Instrument Sans | Section / slide title |
| H3 | 28 / 1.25 | 600 | Instrument Sans | Subsection |
| Title | 24 / 1.3 | 600 | Instrument Sans | Block-screen headline ("Rod belek!") |
| H4 | 22 / 1.3 | 600 | Instrument Sans | Card title |
| Body large | 18 / 1.6 | 400 | Inter | Intro, block-screen explanation |
| Body | 16 / 1.55 | 400 | Inter | Default text |
| Button | 16 / 1, +0.01em | 600 | Instrument Sans | Buttons |
| Body small | 14 / 1.5 | 400 | Inter | Evidence list, secondary text |
| Label | 14 / 1.25 | 600 | Inter | Form labels |
| Overline | 13 / 1.4, +0.04em | 600 | Inter | Tags ("DEMO", verdict labels) |
| Caption | 12 / 1.4 | 400 | Inter | Footnotes, domains |

In code, use the matching classes (`text-h1`, `text-body`, …) and never add new font classes.

## Voice (for slides, video subtitles and UI copy)

- Cho9chmen is a warm, street-smart Tunisian cousin. Jokes are about scammers, never about the user.
- **No jokes on block screens involving money or codes.**
- Catchphrases: « Rod belek! » · « Ma tab3ath 7atta code! » · slogan **« مع الشقشمان تحس بالامان »**
- Pitch and video narration are in **French or English** only. Darja appears only inside the product (with subtitles).

## Hackathon rules that affect visuals

- Phishing examples use **fictional brands only** ("BET Bank", `betbank.example`) with a visible **DEMO** marker. Never show a real bank's logo on a fake page.
- No real names, phone numbers, card or ID numbers in screenshots or the video.
- The fonts (Instrument Sans, Inter, Cairo) are SIL Open Font License fonts. List them in the root `README.md` disclosure list.
