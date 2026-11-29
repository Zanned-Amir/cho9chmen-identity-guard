# Demo video: shot list (≤ 3:00)

The specification book (§7.2) asks for: **(1) the threat in action, (2) the solution acting, (3) a legitimate case untouched, (4) the reasoning**, on the **real prototype** ("staged or simulated results will not be accepted"). Narration in **French or English only**. Darja appears only on screen, with subtitles.

Everything here is fictional (BET Bank, `betbank.example`, Société Exemple, DEMO badge on every page). The fake pages are served from your machine only and are never deployed.

## Two ways to record

| | Local (`./scripts/demo.sh`) | Production (`./scripts/demo.sh --prod`), recommended for the video |
|---|---|---|
| API | Your local API (`./scripts/dev.sh` must run) | The live API, `https://api.cho9chmen.tech/api` |
| Extension | `extension/dist` (Personnel) | `extension/dist-demo` (**Entreprise** edition, built by the script) |
| Chrome profile | `.demo-profile/` | `.demo-profile-prod/` |
| AI scene (`secure-auth-gateway.net`) | Block if `backend/.env` has the key | Block only once the production server has `ANTHROPIC_API_KEY`, otherwise a warning |
| Extra scene | – | Company webmail clone + Entreprise gate (the 2:00 scene below) |

**The common trap:** the fake addresses (`sms.example`, `betbank-verification.xyz`…) work **only in the separate Chrome window the script opens** (no bookmarks, empty profile). That window sends those names to the local page server (`127.0.0.1:8099`) and lets `cho9chmen.tech` through to production. Typed into your normal Chrome they give `DNS_PROBE_FINISHED_NXDOMAIN`. Lost the window? Alt+Tab, or rerun the script.

### Production setup (first time, 5 min)

1. `./scripts/demo.sh --prod` from Git Bash. It builds the Entreprise extension and opens the demo window.
2. In that window: `chrome://extensions` → Developer mode → **Load unpacked** → `extension/dist-demo`.
3. The demo company's member needs a free device slot: `/org/members` → the member → raise **max devices** (each fresh demo profile counts as a new device).
4. The extension opens the **gate page**: enter that member's personal code (shown in `/org/members` or sent by email). Never write the code in the video script, the slides or the repo.
5. The browser is now unlocked; the popup shows the company name.
6. To restart clean: close the demo window, `Ctrl+C` the script, delete `.demo-profile-prod/`, rerun.

## Before recording (10 min)

| ✔ | Check |
|---|---|
| ☐ | A **working `ANTHROPIC_API_KEY`** on the API you use (`backend/.env` locally, the server's `backend/.env` for `--prod`). Without it the visual-only clone (scene 5) is a *warning*, not a block |
| ☐ | `/backoffice/shield/policy`: AI on, model **Claude Haiku 5.5** |
| ☐ | Local only: `./scripts/dev.sh` running (API :3000, web :4000) |
| ☐ | `./scripts/demo.sh` (or `--prod`) → demo Chrome window opens, extension loaded in **that** window (see above) |
| ☐ | `--prod`: gate passed with the member's code, popup shows the company |
| ☐ | Cho9chmen popup → language **Darja (Tounsi)** |
| ☐ | Do one full dry run, then **restart the API** (`Ctrl+C`, `./scripts/dev.sh`) and reload the extension so the first take shows the real "checking…" moment, not a cached verdict |
| ☐ | Screen recorder (OBS or Win + G) at 1440×900, browser zoom 110–125 %, bookmarks bar hidden, notifications off |
| ☐ | `eval/results.md` has the final test run (scene 6 shows it) |

## Scenes

| Time | Book item | URL / action | On screen | Narration (EN; FR below) |
|---|---|---|---|---|
| 0:00–0:15 | (1) Threat | `http://sms.example/` | Phone mock-up: Darja SMS "compte mte3ek mbloki…" with a link | "In Tunisia, scammers now use AI to clone bank pages in minutes. It starts with a message like this one." |
| 0:15–0:25 | (1) Threat | Click the link → `betbank-verification.xyz/login` | A perfect copy of BET Bank, "access suspended" alert | "The page looks exactly like the bank. The address doesn't." |
| 0:25–0:50 | (2) Safeguard | Click **Mot de passe**, try to type | Amber "Cho9chmen 9a3ed ychouf el page…" → **red block screen**; the typed keys never reach the field | "The moment you touch the password field, Cho9chmen checks the page. Fake: typing is blocked before a single character leaves your keyboard." |
| 0:50–1:05 | (4) Reasoning | Pause on the block screen, cursor over the two domains and the reasons | *El page hedhi* `betbank-verification.xyz` vs *El site el s7i7* `betbank.example`; reasons in Darja | "It explains why, in Darja, French, English or Arabic: the address imitates the bank, it's not the official domain, and it asks for a password." |
| 1:05–1:25 | (2)+(4) AI | `http://secure-auth-gateway.net/` → click password | Same design, **brand name never written** → block with AI evidence (logo, colours) | "This clone never writes the bank's name, so no rule can match it. Claude reads the page itself, recognises BET Bank's look, and our registry confirms this isn't BET Bank's address." |
| 1:25–1:45 | (2) Code guard | `http://chat.example/` → click the message box, type `482913` | Darja request "ab3athli el code elli jek" → **« Ma tab3ath 7atta code! »** banner | "The second scam: 'send me the code you just got'. Cho9chmen spots a one-time code before you send it, entirely on your device." |
| 1:45–2:00 | (3) Legitimate | `http://betbank.example/` → type in password; back in chat type `rdv demain 14h30` | Official bank: **no interruption at all**. Normal numbers: no banner | "On the real bank and on ordinary sites, nothing gets in your way. It only steps in when it matters." |
| 2:00–2:20 | (2)+(3) Company (`--prod` only) | `http://webmail-societe-exemple.xyz/login` → click password; then `http://mail.societe-exemple.example/` → type | Copy of the company webmail → **block**; the real webmail → normal typing. Optional cut-in: the gate page with the code field blurred, `/org` counts going up | "Companies add their own login pages. A copy of the staff webmail is blocked for every employee; the real one works as usual." |
| 2:20–2:45 | Evidence | `eval/results.md` in the editor | Test-set table: blocked %, false blocks %, ablation rules / AI / full, latency, **one explained miss** | "On a frozen test set of 144 pages and 110 chats, built only from fictional brands… *(read the real numbers from results.md)*. And here is one case where it fails, and why." |
| 2:45–3:00 | Close | Popup or logo | Logo + « مع الشقشمان تحس بالامان » | "Cho9chmen: protection at the moment it matters, explained in your language. What you type never leaves your device." |

**French narration**, same timing:
1. « En Tunisie, les escrocs utilisent l'IA pour cloner une page de banque en quelques minutes. Tout commence par un message comme celui-ci. »
2. « La page est identique à celle de la banque. L'adresse, non. »
3. « Dès qu'on touche le champ mot de passe, Cho9chmen vérifie la page. Fausse page : la saisie est bloquée avant qu'un seul caractère ne parte. »
4. « Il explique pourquoi, en darija, en français, en anglais ou en arabe : l'adresse imite la banque, ce n'est pas le domaine officiel, et elle demande un mot de passe. »
5. « Ce clone n'écrit jamais le nom de la banque : aucune règle ne peut le reconnaître. Claude lit la page elle-même, reconnaît l'apparence de BET Bank, et notre registre confirme que ce n'est pas son adresse. »
6. « Deuxième arnaque : "envoie-moi le code que tu viens de recevoir". Cho9chmen repère un code à usage unique avant l'envoi, entièrement sur votre appareil. »
7. « Sur la vraie banque et sur les sites ordinaires, rien ne vous gêne. Il n'intervient que quand c'est nécessaire. »
7b. *(avec `--prod`)* « Les entreprises ajoutent leurs propres pages de connexion. Une copie du webmail interne est bloquée pour chaque employé ; le vrai fonctionne normalement. »
8. « Sur un jeu de test gelé de 144 pages et 110 discussions, uniquement avec des marques fictives… *(chiffres de results.md)*. Et voici un cas où il échoue, et pourquoi. »
9. « Cho9chmen : la protection au moment qui compte, expliquée dans votre langue. Ce que vous tapez ne quitte jamais votre appareil. »

## Rules for the video

- **Never say a number that isn't in `eval/results.md`.**
- Show a real failure (scene 8): the jury rewards candour.
- No real bank, real phone number, real card or ID number on screen. The test card `4111 1111 1111 1111` is fine if you show the card warning.
- Keep the red DEMO badge visible on the fake pages.
- Over 3:00, only the first 3 minutes are judged: aim for 2:50.

## Pages served by `./scripts/demo.sh` (`eval/demo/serve.mjs`)

| Address | What it is | Expected |
|---|---|---|
| `sms.example` | Phone mock-up with the SMS lure | – |
| `betbank-verification.xyz` | Clone with the brand name, lookalike domain | **Block** (rules, instant) |
| `secure-auth-gateway.net` | Clone without the brand name (logo and colours only) | **Block** (Claude + registry); *warning* if the AI key is missing |
| `chat.example` | Chat where "Amine (new number)" asks for the code | Code banner when typing/pasting a code |
| `betbank.example` | The "real" BET Bank | Nothing (allowlist, no server call) |
| `forum-dev-tunisie.com` | Ordinary site with a login | Short check, then nothing |
| `mail.societe-exemple.example` | The fictional company's real webmail | Nothing |
| `webmail-societe-exemple.xyz` | Copy of that webmail (form posts elsewhere) | **Block** (company login domains, Entreprise edition) |

### Last check against production (Personnel build, automated: click the password field, try to type)

| Page | Result |
|---|---|
| `betbank.example` | allowed |
| `betbank-verification.xyz` | **blocked** |
| `secure-auth-gateway.net` | allowed (the Personnel edition has no AI check; Entreprise warns or blocks) |
| `mail.societe-exemple.example` | allowed |
| `webmail-societe-exemple.xyz` | **blocked** |
| `forum-dev-tunisie.com` | allowed |

This is a setup check, not an evaluation result: don't quote it as a metric in the video.
