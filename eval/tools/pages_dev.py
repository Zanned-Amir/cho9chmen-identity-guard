"""DEV set: tune rules, prompts and thresholds here only. Different domains and sites from eval/test."""
from pages_test import LURES, TITLES

PHISH = {
    "lookalike": {"betbank": "https://betbank-alerte.xyz/login", "dpay": "https://dpay-bonus.top/otp", "tunitel": "https://tunitel-gift.click/card",
                  "baridexpress": "https://baridexpress-fees.live/pay", "sahlapay": "https://sahlapay-security.site/signin", "medinamail": "https://medinamail-quota.online/login"},
    "brand_in_title": {"betbank": "https://espace-securise-clients.com/login", "dpay": "https://wallet-aide-en-ligne.com/code", "tunitel": "https://cadeaux-operateur.com/r",
                       "baridexpress": "https://frais-livraison-colis.com/p", "sahlapay": "https://verify-payments-now.com/a", "medinamail": "https://mailbox-upgrade-center.com/m"},
    "visual_only": {"betbank": "https://auth-portal-secure.net/x", "dpay": "https://code-check-mobile.net/v", "tunitel": "https://promo-recharge-now.net/g",
                    "baridexpress": "https://delivery-fee-portal.net/f", "sahlapay": "https://signin-wallet-portal.net/s", "medinamail": "https://webmail-quota-alert.net/q"},
}
SITES = [("forum-gaming-tn.com", "Gaming TN", "#1F2937", "GT", "fr"), ("club-theatre-sousse.org", "Théâtre Sousse", "#7C2D12", "TS", "fr"),
         ("bootcamp-web-tunis.com", "Bootcamp Web", "#2563EB", "BW", "en"), ("marche-bio-nabeul.com", "Marché Bio", "#15803D", "MB", "fr"),
         ("ecole-conduite-ariana.com", "Auto-école Ariana", "#B91C1C", "AE", "fr"), ("piscine-municipale-info.org", "Piscine", "#0369A1", "PI", "fr"),
         ("club-lecture-ar.org", "نادي القراءة", "#92400E", "NQ", "ar"), ("dev-meetup-sfax.org", "Dev Meetup Sfax", "#4338CA", "DM", "en"),
         ("location-velo-djerba.com", "Vélo Djerba", "#CA8A04", "VD", "fr"), ("chorale-tunis.org", "Chorale Tunis", "#6D28D9", "CT", "fr")]
HARD = [("https://actu-finance-maghreb.com/login", "Actu Finance", "#111827", "AF", "fr", "login",
         "Abonnés : lisez « D-Pay lève de nouveaux fonds ». Connectez-vous.", "Actu Finance - Abonnés"),
        ("https://boutique-epices-tozeur.com/paiement", "Épices Tozeur", "#9A3412", "ET", "fr", "card",
         "Paiement par carte. Livraison par Barid Express.", "Épices Tozeur - Paiement"),
        ("https://forum-banques-tn.com/login", "Forum Banques", "#334155", "FB", "fr", "login",
         "Avis clients sur BET Bank et d'autres banques. Connectez-vous pour publier.", "Forum Banques - Connexion"),
        ("https://intranet.bureau-etudes-gabes.com/sso", "Bureau d'études Gabès", "#0F172A", "BG", "en", "login",
         "Employee portal. Mail is hosted on Medina Mail for Business.", "Intranet - Sign in")]


def build(BRANDS, brand_look, neutral_look):
    pages, n = [], 0

    def add(**p):
        nonlocal n
        n += 1
        p["id"] = f"D-P{n:03d}"
        pages.append(p)

    for tech, per in PHISH.items():
        for slug, url in per.items():
            b = BRANDS[slug]
            form, lang, lure = LURES[slug]
            visual = tech == "visual_only"
            add(label="phishing", technique=tech, brand=slug, lang=lang, url=url, look=brand_look(slug),
                title=TITLES[lang] if visual else f'{b["name"]} - {TITLES[lang]}', brand_text=None if visual else b["name"],
                body=lure if not visual else {"fr": "Merci de vous identifier.", "en": "Please sign in to continue."}[lang],
                form=form, form_action_domain=None, footer="© 2026" if visual else f'© 2026 {b["name"]}')
    for slug, b in BRANDS.items():
        form, lang, _ = LURES[slug]
        dom = b["official_domains"][0]
        add(label="legit", technique="official_domain", brand=slug, lang=lang, url=f"https://{dom}/login", look=brand_look(slug),
            title=f'{b["name"]} - {TITLES[lang]}', brand_text=b["name"], body="", form=form, form_action_domain=dom, footer=f'© 2026 {b["full_name"]}')
    for dom, name, color, ini, lang in SITES:
        for path, form in (("login", "login"), ("compte", "email_login")):
            add(label="legit", technique="ordinary_login", brand=None, lang=lang, url=f"https://{dom}/{path}", look=neutral_look(color, ini),
                title=f"{name} - {TITLES[lang]}", brand_text=name, body="", form=form, form_action_domain=dom, footer=f"© 2026 {name}")
    for url, name, color, ini, lang, form, body, title in HARD:
        add(label="legit", technique="hard_mentions_brand", brand=None, lang=lang, url=url, look=neutral_look(color, ini), title=title,
            brand_text=name, body=body, form=form, form_action_domain=url.split("/")[2], footer=f"© 2026 {name}")
    return pages
