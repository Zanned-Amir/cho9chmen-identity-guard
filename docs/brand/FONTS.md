# Fonts

Three families, all under the **SIL Open Font License 1.1** (free for commercial use, can be bundled). List them in the root `README.md` disclosure list.

| Family | Role | Weights | In the code | Files for design tools |
|---|---|---|---|---|
| **Instrument Sans** | Headings, buttons, the logo wordmark, slide titles | 400 · 600 · 700 | Local `.ttf` in `frontend/app/assets/fonts/instrumentSans/`, loaded by `@font-face` in `app.css` → `font-heading` | [fonts/](fonts/) (`InstrumentSans-Regular/SemiBold/Bold.ttf`) |
| **Inter** (variable) | Body text, labels, captions, tags | 400 · 600 · 700 | npm `@fontsource-variable/inter` → `font-sans` (default for `html`) | Install "Inter" from [Google Fonts](https://fonts.google.com/specimen/Inter). `fonts/inter-latin-wght-normal.woff2` is the web file only |
| **Cairo** | Arabic script (Darja in Arabic letters, MSA) | 400 · 600 · 700 | **Not bundled yet.** Add it as a local file when Arabic UI is built | Install "Cairo" from [Google Fonts](https://fonts.google.com/specimen/Cairo) |

**Only weights 400, 600 and 700.** No light, medium, black or italics.

## CSS stacks

```css
--font-heading: "Instrument Sans", sans-serif;   /* class: font-heading */
--font-sans: "Inter Variable", sans-serif;       /* class: font-sans (default) */
```

When Cairo is added, append it to both stacks so Arabic letters fall back to it automatically:

```css
--font-heading: "Instrument Sans", "Cairo", sans-serif;
--font-sans: "Inter Variable", "Cairo", sans-serif;
```

## Rules per surface

| Surface | How fonts are loaded |
|---|---|
| Web app (`frontend/`) | Already set up in `app.css`; just use the typography classes |
| Chrome extension (`extension/`) | **Bundle the font files inside the extension** and declare them with `@font-face` in the Shadow DOM stylesheet. Never load fonts from Google or a CDN: a remote font request on every page would leak the user's browsing |
| Mobile (`mobile/`) | Load the `.ttf` files with `expo-font` at startup; reference them through the NativeWind config |
| Slides, video titles, Figma | Install the three families locally from this folder and Google Fonts |
| SVG logo files | The text is already converted to outlines; no font needed |

## Fallbacks

- If Instrument Sans fails to load, the browser uses the system sans-serif. That's acceptable; don't add Arial or Helvetica to the stack.
- In slides on a machine without the fonts, export to **PDF** before presenting so the fonts are embedded.
