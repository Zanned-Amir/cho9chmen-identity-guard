# Design Tokens — Typography & Color Usage Guide

## Fonts

| Class          | Font              | Source                          |
|-----------------|--------------------|----------------------------------|
| `font-sans`     | Inter Variable     | `@fontsource-variable/inter`     |
| `font-heading`  | Instrument Sans    | Local `.ttf` (Regular/SemiBold/Bold) |

```tsx
<p className="font-sans">Body text in Inter</p>
<h1 className="font-heading">Heading in Instrument Sans</h1>
```

---

## Typography Scale

Each class already includes font-size + line-height + letter-spacing + font-weight + font-family — no extra classes needed.

| Class            | Size  | Weight   | Font             | Use case              |
|-------------------|-------|----------|-------------------|------------------------|
| `text-display`    | 64px  | Bold     | Instrument Sans   | Hero headline          |
| `text-h1`         | 48px  | Bold     | Instrument Sans   | Page title             |
| `text-h2`         | 36px  | Bold     | Instrument Sans   | Section title          |
| `text-h3`         | 28px  | SemiBold | Instrument Sans   | Subsection title       |
| `text-h4`         | 22px  | SemiBold | Instrument Sans   | Card title             |
| `text-title`      | 24px  | SemiBold | Instrument Sans   | Small titles           |
| `text-price`      | 20px  | Bold     | Instrument Sans   | Product price          |
| `text-body-lg`    | 18px  | Regular  | Inter             | Intro paragraph        |
| `text-body`       | 16px  | Regular  | Inter             | Default body text      |
| `text-button`     | 16px  | SemiBold | Inter             | Button label           |
| `text-body-sm`    | 14px  | Regular  | Inter             | Secondary text         |
| `text-label`      | 14px  | SemiBold | Inter             | Form label             |
| `text-overline`   | 13px  | SemiBold | Inter             | Small tag / eyebrow    |
| `text-caption`    | 12px  | Regular  | Inter             | Captions / footnotes   |

```tsx
<h1 className="text-h1">Page title</h1>          {/* auto: Instrument Sans, Bold */}
<p className="text-body">Body paragraph</p>       {/* auto: Inter, Regular */}
<span className="text-caption">Footnote</span>    {/* auto: Inter, Regular */}
```

---

## Semantic Colors (clean naming — shadcn convention, no duplicated prefixes)

| Token                        | Class examples                                  | Purpose                     |
|--------------------------------|----------------------------------------------------|-------------------------------|
| `--color-background`          | `bg-background`                                    | Main page background         |
| `--color-background-subtle`   | `bg-background-subtle`                             | Slightly off-white surface   |
| `--color-background-cream`    | `bg-background-cream`                              | Card / content background    |
| `--color-background-inverse`  | `bg-background-inverse`                            | Dark section background      |
| `--color-foreground`          | `text-foreground`                                  | Main text color              |
| `--color-foreground-secondary`| `text-foreground-secondary`                        | Secondary text                |
| `--color-foreground-muted`    | `text-foreground-muted`                            | Faint/disabled text          |
| `--color-primary`             | `bg-primary`, `text-primary`, `border-primary`     | Navy brand color               |
| `--color-primary-hover`       | `hover:bg-primary-hover`                           | Hover state for primary btn   |
| `--color-accent`              | `bg-accent`, `text-accent`                         | Orange accent / CTA color      |
| `--color-accent-hover`        | `hover:bg-accent-hover`                            | Hover state for accent btn    |
| `--color-accent-text`         | `text-accent-text`                                 | Orange **text**/links (AA on white) |
| `--color-border`              | `border-border`                                     | Default border                |
| `--color-border-strong`       | `border-border-strong`                              | Stronger border emphasis      |
| `--color-border-subtle`       | `border-border-subtle`, `divide-border-subtle`      | Card outlines & row dividers  |
| `--color-success`             | `text-success`, `bg-success`                       | Success states                |
| `--color-error`               | `text-error`, `bg-error`                           | Error states                  |
| `--color-warning`             | `text-warning`, `bg-warning`                       | Warning states                |
| `--color-info`                | `text-info`, `bg-info`                             | Informational states          |

```tsx
<div className="bg-background text-foreground border border-border">
  <button className="bg-primary text-white hover:bg-primary-hover">
    Confirm order
  </button>
  <p className="text-success">Order placed successfully</p>
  <p className="text-error">Payment failed</p>
</div>
```

---

## Raw Color Palettes (50–900 scale)

| Palette   | Classes                                                     | Use case                          |
|-----------|--------------------------------------------------------------|-------------------------------------|
| Navy      | `bg-navy-50` → `bg-navy-900`, `text-navy-*`                  | Brand navy variations              |
| Orange    | `bg-orange-50` → `bg-orange-900`, `text-orange-*`            | Brand orange variations            |
| Neutral   | `bg-neutral-50` → `bg-neutral-900`, `text-neutral-*`          | Grays for UI chrome                |
| Green     | `bg-green-50`, `bg-green-300`, `bg-green-500`, `bg-green-700` | Success accents                    |
| Red       | `bg-red-50`, `bg-red-300`, `bg-red-500`, `bg-red-700`         | Error accents                      |
| Amber     | `bg-amber-50`, `bg-amber-300`, `bg-amber-500`, `bg-amber-700` | Warning accents                    |

```tsx
<span className="bg-orange-100 text-orange-700 px-2 py-1 rounded-full text-caption">
  Limited stock
</span>
<div className="bg-neutral-100 border border-neutral-300">Neutral card</div>
```

---

## Full Combined Example

```tsx
<section className="bg-background text-foreground">
  {/* Hero */}
  <span className="text-overline text-accent">New collection</span>
  <h1 className="text-display text-primary">
    Pharmacy essentials, delivered fast
  </h1>
  <p className="text-body-lg text-foreground-secondary">
    Trusted products from Tunisian pharmacies.
  </p>
  <button className="text-button bg-accent text-white hover:bg-accent-hover px-6 py-3 rounded-lg">
    Shop now
  </button>

  {/* Section */}
  <h2 className="text-h2 text-primary">Best sellers</h2>

  {/* Card */}
  <div className="border border-border rounded-xl p-4 bg-background-cream">
    <span className="text-overline text-info">Skincare</span>
    <h3 className="text-h4 text-foreground">Vitamin C Serum</h3>
    <p className="text-body-sm text-foreground-secondary">Brightening formula, 30ml.</p>
    <div className="flex justify-between">
      <span className="text-price text-primary">45.00 DT</span>
      <span className="text-caption text-success">In stock</span>
    </div>
  </div>

  {/* Form on dark section */}
  <div className="bg-background-inverse p-6">
    <label className="text-label text-neutral-100">Email address</label>
    <input
      type="email"
      placeholder="you@example.com"
      className="text-body border border-border rounded-md px-4 py-2"
    />
    <button className="text-button bg-orange-500 hover:bg-orange-600 text-white rounded-md px-6 py-2">
      Subscribe
    </button>
  </div>

  {/* Footer */}
  <p className="text-caption text-foreground-muted">© 2026 YourPharma. All rights reserved.</p>
</section>
```

---

## Rules

- Font weights used: **400 (Regular)**, **600 (SemiBold)**, **700 (Bold)** — matches loaded `.ttf` files.
- `text-*` typography classes auto-apply font-size, line-height, letter-spacing, font-weight, AND font-family — no extra classes needed for any of these.
- Heading-scale classes (`text-display`, `text-h1`–`text-h4`, `text-title`, `text-price`) → Instrument Sans automatically.
- Body-scale classes (`text-body-lg`, `text-body`, `text-button`, `text-body-sm`, `text-label`, `text-overline`, `text-caption`) → Inter automatically.
- Semantic color tokens follow shadcn convention (`background`/`foreground`/`primary`/`accent`) — no duplicated prefixes like `bg-bg-*` or `text-text-*`.
- Use semantic tokens in components; reserve raw palette classes (`bg-orange-500`, `bg-navy-700`) for one-off accents, badges, or charts.
- Orange **text** uses `text-accent-text` (#e06e0d), never `text-accent` (#f58219) — the brighter accent is a fill colour and only reaches ~2.7:1 on white.
- Card outlines and row dividers use `border-border-subtle` (#eeedea); `border-border` (#e0ded9) is for inputs and controls that need a visible edge.
- Page titles on the storefront are `text-primary` (navy), not `text-foreground` — that is what makes a page read as branded rather than as body copy.
- Never mix Tailwind v3 (`@tailwind base;`) and v4 (`@import "tailwindcss";`) syntax in the same project.
