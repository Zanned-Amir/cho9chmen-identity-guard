# Demo video: shot list (≤ 3:00)

The specification book (§7.2) asks for: **(1) the threat in action, (2) the solution acting, (3) a legitimate case untouched, (4) the reasoning**, on the **real prototype** ("staged or simulated results will not be accepted"). Narration in **French or English only**. Darja appears only on screen, with subtitles.

Everything here is fictional (BET Bank, `betbank.example`, DEMO badge on every page) and runs on your machine only.

## Before recording (10 min)

| ✔ | Check |
|---|---|
| ☐ | `backend/.env` has a **working `ANTHROPIC_API_KEY`**. Without it the visual-only clone (scene 4) is a *warning*, not a block |
| ☐ | `/backoffice/shield/policy`: AI on, model **Claude Haiku 5.5** |
| ☐ | `./scripts/dev.sh` running (API :3000, web :4000) |
| ☐ | `./scripts/demo.sh` → demo Chrome window opens. First time only: load `extension/dist` unpacked in that window (the script prints the steps) |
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
| 1:45–2:10 | (3) Legitimate | `http://betbank.example/` → type in password; then `http://forum-dev-tunisie.com/` → wait for the check, type; back in chat type `rdv demain 14h30` | Official bank: **no interruption at all**. Ordinary forum: a short check, then normal typing. Normal numbers: no banner | "On the real bank and on ordinary sites, nothing gets in your way. It only steps in when it matters." |
| 2:10–2:45 | Evidence | `eval/results.md` in the editor | Test-set table: blocked %, false blocks %, ablation rules / AI / full, latency, **one explained miss** | "On a frozen test set of 144 pages and 110 chats, built only from fictional brands… *(read the real numbers from results.md)*. And here is one case where it fails, and why." |
| 2:45–3:00 | Close | Popup or logo | Logo + « مع الشقشمان تحس بالامان » | "Cho9chmen: protection at the moment it matters, explained in your language. What you type never leaves your device." |

**French narration**, same timing:
1. « En Tunisie, les escrocs utilisent l'IA pour cloner une page de banque en quelques minutes. Tout commence par un message comme celui-ci. »
2. « La page est identique à celle de la banque. L'adresse, non. »
3. « Dès qu'on touche le champ mot de passe, Cho9chmen vérifie la page. Fausse page : la saisie est bloquée avant qu'un seul caractère ne parte. »
4. « Il explique pourquoi, en darija, en français, en anglais ou en arabe : l'adresse imite la banque, ce n'est pas le domaine officiel, et elle demande un mot de passe. »
5. « Ce clone n'écrit jamais le nom de la banque : aucune règle ne peut le reconnaître. Claude lit la page elle-même, reconnaît l'apparence de BET Bank, et notre registre confirme que ce n'est pas son adresse. »
6. « Deuxième arnaque : "envoie-moi le code que tu viens de recevoir". Cho9chmen repère un code à usage unique avant l'envoi, entièrement sur votre appareil. »
7. « Sur la vraie banque et sur les sites ordinaires, rien ne vous gêne. Il n'intervient que quand c'est nécessaire. »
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
