# Colours

Source of truth: `frontend/app/app.css` (Tailwind v4 `@theme`). This page explains **which colour to use where**. If a value here ever differs from `app.css`, the code wins: fix this page.

Swatch sheet: [colors/palette.png](colors/palette.png) · machine-readable: [colors/palette.json](colors/palette.json)

## The 60-30-10 rule

Every screen, slide and visual follows it:

| Share | Role | Main colours | Used for |
|---|---|---|---|
| **60 %** | Neutral surfaces | `#FFFFFF`, `#F7F6F4` | Page and card backgrounds, empty space, dividers |
| **30 %** | Navy: brand and trust | `#0D2853` | Headers, titles, primary buttons, extension popup header, block-screen backdrop |
| **10 %** | Orange accent: Cho9chmen | `#F58219` | The **one** main call to action per screen, Cho9chmen highlights, small badges |

If a screen has two orange buttons, one of them should be navy or a text link.

## Semantic tokens (use these in code)

### Surfaces and borders

| Token | Tailwind class | Hex | Use |
|---|---|---|---|
| `--color-background` | `bg-background` | `#FFFFFF` | Page, cards, block-screen card |
| `--color-background-subtle` | `bg-background-subtle` | `#F7F6F4` | Alternating sections, sidebars, empty states |
| `--color-background-inverse` | `bg-background-inverse` | `#0D2853` | Navy blocks, block-screen backdrop |
| `--color-border` | `border-border` | `#E0DED9` | **Inputs and controls** |
| `--color-border-subtle` | `border-border-subtle` | `#EEEDEA` | **Card outlines and dividers** |

### Brand

| Token | Tailwind class | Hex | Use |
|---|---|---|---|
| `--color-primary` | `bg-primary` / `text-primary` | `#0D2853` | Primary buttons, page titles, links |
| `--color-primary-hover` | `hover:bg-primary-hover` | `#0B2148` | Hover on navy buttons |
| `--color-accent` | `bg-accent` | `#F58219` | Orange **fills** only (main CTA, badge, the 9 in the logo) |
| `--color-accent-hover` | `hover:bg-accent-hover` | `#E06E0D` | Hover on orange buttons |
| `--color-accent-text` | `text-accent-text` | `#E06E0D` | Orange **text** on white |

### Text

| Token | Tailwind class | Hex | Use |
|---|---|---|---|
| `--color-foreground` | `text-foreground` | `#050E1F` | Body text |
| `--color-foreground-secondary` | `text-foreground-secondary` | `#66635C` | Secondary text, evidence lists, captions |
| `--color-foreground-muted` | `text-foreground-muted` | `#A8A49B` | Placeholders, disabled, footnotes (never for important info: low contrast) |
| — | `text-white` | `#FFFFFF` | Text on navy, red or orange fills |

## Verdict colours

The guard has four states. **On a verdict surface the state colour takes the 10 % slot, and orange is not used next to it**, so users never confuse "Cho9chmen orange" with "danger red".

| State | Token | Strong | Soft background | Used for |
|---|---|---|---|---|
| Allow / safe | `--color-success` | `#2EA84A` | `green-50` `#E7F6EE` | "Official site" badge, popup "protected" status |
| Checking / warning | `--color-warning` | `#F1A92B` | `amber-50` `#FEF4E6` | "Cho9chmen is checking…" bar, code/card warning banner |
| Block | `--color-error` | `#E5484D` | `red-50` `#FDECEC` | Block-screen header strip, icon, danger text |
| Info | `--color-info` | `#2E5793` | `navy-50` `#EAEEF4` | Neutral tips, "why was this blocked?" notes |

Darker shades: `green-700` `#1E7A36`, `amber-700` `#B97A12`, `red-700` `#B42D31`. Use them for icons and bold labels on the soft backgrounds; keep normal-size text in `text-foreground`.

## Screen recipes

**Block screen**
- Backdrop: navy `#0D2853` at high opacity (the 30 %).
- Card: white (the 60 %).
- Header strip, icon and "danger" heading: red `#E5484D` (the 10 %). No orange anywhere on this screen.
- "Go to the real site": navy button, white text.
- "Continue anyway": plain text link in `text-foreground-secondary`.

**Checking bar:** `amber-50` background, `text-foreground` text, amber `#F1A92B` spinner and icon. (`amber-700` text on `amber-50` is only 3.3:1, too low for small text.)

**Code / card warning banner:** `amber-50` background, left border `#F1A92B`, heading in `text-foreground`.

**Extension popup:** navy header with the white logo, white body, green "protected" pill when active.

**Slides and video:** white or `#F7F6F4` slides with navy titles. Use one navy slide per section as a divider. Orange only on the key number or the slogan.

## Full scales (for one-off accents only)

Use semantic tokens in components. Raw scale classes (`navy-700`, `orange-100`…) are for rare one-off accents.

| Step | Navy | Orange | Neutral |
|---|---|---|---|
| 50 | `#EAEEF4` | `#FFF4EC` | `#F7F6F4` |
| 100 | `#BCCBE3` | `#FDD3AE` | `#EEEDEA` |
| 200 | `#8EA6CC` | `#FBB77B` | `#E0DED9` |
| 300 | `#5E7FB0` | `#F9A158` | `#C7C4BD` |
| 400 | `#2E5793` | `#F79038` | `#A8A49B` |
| 500 | `#0D2853` | `#F58219` | `#87837A` |
| 600 | `#0B2148` | `#E06E0D` | `#66635C` |
| 700 | `#091A39` | `#BC5A0B` | `#4A4843` |
| 800 | `#07142C` | `#8E4308` | `#2E2D2A` |
| 900 | `#050E1F` | `#5F2D05` | `#1A1917` |

## Contrast (WCAG AA)

| Combination | Ratio | OK for |
|---|---|---|
| `#050E1F` on white | ~19:1 | Everything |
| `#0D2853` on white | ~14:1 | Everything |
| White on `#0D2853` | ~14:1 | Everything |
| `#66635C` on white | ~6:1 | Body text |
| `#E06E0D` on white | ~3.3:1 | **Large or bold text only** (≥ 18 px, or ≥ 14 px bold) |
| `#F58219` on white | ~2.7:1 | **Never as text.** Fills and icons only |
| `#A8A49B` on white | ~2.4:1 | Placeholders and disabled states only |
| White on `#E5484D` | ~3.9:1 | Bold headings on the red strip; keep body text on the white card |

Check every new screen, especially the block screen, with a contrast checker.

## Don't

- Don't invent colours or use hex values in components: use tokens.
- Don't put orange next to red or amber on a verdict surface.
- Don't use red for anything that isn't a block or an error (no red "Delete" icons on the install page, for example).
- Don't use gradients, glows or neon "cyber" effects. The brand is calm and trustworthy, not hacker-style.
- Don't use a real bank's colours on our own screens. Fake pages in `eval/` use fictional brands only.
