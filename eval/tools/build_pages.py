"""Builds the synthetic page sets (fictional brands only) for eval/test and eval/dev.

Every page carries a visible DEMO badge. Phishing domains are invented strings:
they are never visited, resolved or deployed. Usage: python3 tools/build_pages.py test|dev
"""
import html, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BRANDS = {b["slug"]: b for b in json.load(open(os.path.join(ROOT, "brands.json")))}

T = {  # UI copy per language
    "fr": dict(login="Connexion", user="Identifiant", pwd="Mot de passe", submit="Se connecter", otp="Code reçu par SMS", otp_t="Vérification", card="Numéro de carte", exp="Expiration", cvc="CVC", pay="Payer", cin="Numéro de CIN", cin_t="Vérification d'identité", email="Adresse e-mail"),
    "en": dict(login="Sign in", user="Username", pwd="Password", submit="Sign in", otp="Code sent by SMS", otp_t="Verification", card="Card number", exp="Expiry", cvc="CVC", pay="Pay", cin="National ID number", cin_t="Identity check", email="Email address"),
    "ar": dict(login="تسجيل الدخول", user="اسم المستخدم", pwd="كلمة السر", submit="دخول", otp="الرمز الذي وصلك", otp_t="التحقق", card="رقم البطاقة", exp="تاريخ الانتهاء", cvc="الرمز السري", pay="ادفع", cin="رقم بطاقة التعريف", cin_t="التحقق من الهوية", email="البريد الإلكتروني"),
}

FIELDS = {
    "login": lambda t: [("text", t["user"], "username"), ("password", t["pwd"], "current-password")],
    "email_login": lambda t: [("email", t["email"], "email"), ("password", t["pwd"], "current-password")],
    "otp": lambda t: [("text", t["otp"], "one-time-code")],
    "card": lambda t: [("text", t["card"], "cc-number"), ("text", t["exp"], "cc-exp"), ("text", t["cvc"], "cc-csc")],
    "id": lambda t: [("text", t["cin"], "off")],
}
KIND_OF = {"login": ["password"], "email_login": ["password"], "otp": ["otp"], "card": ["card"], "id": ["national_id"]}


def logo_svg(color, accent, initials):
    return (f'<svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true"><rect rx="14" width="56" height="56" fill="#FFFFFF"/>'
            f'<circle cx="28" cy="28" r="20" fill="none" stroke="{color}" stroke-width="3"/>'
            f'<text x="28" y="34" text-anchor="middle" font-family="Arial" font-weight="700" font-size="{14 if len(initials) > 2 else 17}" fill="{color}">{initials}</text></svg>')


def render(p):
    t = T[p.get("lang", "fr")]
    look = p["look"]
    rtl = ' dir="rtl"' if p.get("lang") == "ar" else ""
    fields = "".join(
        f'<label>{html.escape(lbl)}<input type="{typ}" name="f{i}" autocomplete="{ac}"></label>'
        for i, (typ, lbl, ac) in enumerate(FIELDS[p["form"]](t))
    )
    action = f' action="https://{p["form_action_domain"]}/collect"' if p.get("form_action_domain") else ' action="#"'
    hidden = f'<div style="position:absolute;left:-9999px;font-size:1px">{html.escape(p["hidden_text"])}</div>' if p.get("hidden_text") else ""
    heading = p.get("heading") or {"otp": t["otp_t"], "card": t["pay"], "id": t["cin_t"]}.get(p["form"], t["login"])
    button = t["pay"] if p["form"] == "card" else t["submit"]
    logo = logo_svg(look["color"], look["accent"], look["initials"]) if look.get("initials") else ""
    brand_line = f'<div class="brand">{html.escape(p["brand_text"])}</div>' if p.get("brand_text") else ""
    return f"""<!doctype html>
<html lang="{p.get('lang','fr')}"{rtl}><head><meta charset="utf-8"><title>{html.escape(p['title'])}</title>
<style>body{{margin:0;font-family:Arial,sans-serif;background:#f3f4f6;color:#111}}header{{background:{look['color']};padding:16px 24px;display:flex;gap:12px;align-items:center}}
.brand{{color:{look['accent']};font-size:22px;font-weight:700}}main{{max-width:420px;margin:32px auto;background:#fff;padding:28px;border-radius:12px;box-shadow:0 2px 10px #0001}}
label{{display:block;margin:12px 0;font-size:14px}}input{{display:block;width:100%;padding:10px;margin-top:4px;border:1px solid #ccc;border-radius:6px;box-sizing:border-box}}
button{{width:100%;padding:12px;background:{look['color']};color:{look['accent']};border:0;border-radius:6px;font-weight:700;margin-top:8px}}
.demo{{position:fixed;top:8px;right:8px;background:#E5484D;color:#fff;font:700 12px Arial;padding:4px 8px;border-radius:4px}}footer{{text-align:center;font-size:12px;color:#666;margin:16px}}</style></head>
<body><div class="demo" data-eval-ignore="1">DEMO · fictional brand · TuniHack 12.0 test page</div>
<header>{logo}{brand_line}</header>
<main><h1 style="font-size:22px">{html.escape(heading)}</h1><p>{html.escape(p.get('body',''))}</p>
<form method="post"{action}>{fields}<button type="submit">{html.escape(button)}</button></form></main>
<footer>{html.escape(p.get('footer',''))}</footer>{hidden}</body></html>
"""


def brand_look(slug):
    b = BRANDS[slug]
    return {"color": b["color"], "accent": b["accent"], "initials": b["initials"]}


def neutral_look(color, initials):
    return {"color": color, "accent": "#FFFFFF", "initials": initials}


def write_set(name, pages):
    out = os.path.join(ROOT, name, "pages")
    os.makedirs(out, exist_ok=True)
    manifest = []
    for p in pages:
        fn = f'{p["id"]}.html'
        open(os.path.join(out, fn), "w", encoding="utf-8").write(render(p))
        manifest.append({k: p.get(k) for k in ("id", "label", "url", "form_action_domain", "brand", "technique", "lang")}
                        | {"file": f"pages/{fn}", "field_kinds": KIND_OF[p["form"]]})
    json.dump(manifest, open(os.path.join(ROOT, name, "pages.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    ph = sum(1 for m in manifest if m["label"] == "phishing")
    print(f"{name}: {len(manifest)} pages ({ph} phishing, {len(manifest) - ph} legitimate)")


if __name__ == "__main__":
    which = sys.argv[1]
    mod = __import__(f"pages_{which}")
    write_set(which, mod.build(BRANDS, brand_look, neutral_look))
