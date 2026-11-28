import { AlertTriangle, Check, SendHorizontal } from "lucide-react";
import { Link } from "react-router";
import { IdentityWallpaper } from "@/components/common/IdentityWallpaper";
import { Logo, Toggle } from "@/components/ui";
import { AUDIENCES } from "../content";

function Points({ points, onDark = false }: { points: readonly string[]; onDark?: boolean }) {
  return (
    <ul className="mt-6 flex flex-col gap-3">
      {points.map((point) => (
        <li key={point} className={`flex items-start gap-3 text-body-lg ${onDark ? "text-navy-50" : "text-foreground"}`}>
          <Check className={`mt-1 size-5 shrink-0 ${onDark ? "text-accent" : "text-success"}`} aria-hidden />
          {point}
        </li>
      ))}
    </ul>
  );
}

/** A chat where a fake "advisor" asks for the SMS code (synthetic conversation). */
function CodeGuardChat() {
  return (
    <div className="w-full max-w-[440px] overflow-hidden rounded-3xl border border-border-subtle bg-white shadow-[0_24px_70px_rgba(13,40,83,0.14)]" aria-hidden>
      <div className="flex items-center gap-3 border-b border-border-subtle px-5 py-3.5">
        <span className="grid size-9 place-items-center rounded-full bg-navy-50 text-label text-primary">S</span>
        <div>
          <p className="text-label text-foreground">Sami · Service client BET</p>
          <p className="text-caption text-foreground-muted">en ligne</p>
        </div>
      </div>
      <div className="flex flex-col gap-2.5 bg-background-subtle px-4 py-5">
        <p className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-body-sm text-foreground shadow-sm">
          Sallem, ena men service client BET Bank. Famma mouchkla fi compte mte3ek.
        </p>
        <p className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-body-sm text-foreground shadow-sm">
          Taw jak code b SMS, ab3athouli bech nfakklek el compte 🙏
        </p>
        <p className="ms-auto max-w-[70%] rounded-2xl rounded-tr-sm bg-green-50 px-3.5 py-2.5 text-body-sm text-foreground">Ok, lahtha</p>
      </div>
      <div className="border-t border-border-subtle p-3">
        <div className="mb-2.5 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-3">
          <Logo variant="icon" className="size-8 shrink-0" />
          <div>
            <p className="flex items-center gap-1.5 text-label text-foreground">
              <AlertTriangle className="size-4 text-warning" />
              Ma tab3ath 7atta code !
            </p>
            <p className="mt-0.5 text-caption text-foreground-secondary">
              Ce message contient un code reçu par SMS. Aucune banque ni aucun ami n'en a besoin.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-warning bg-white px-4 py-2.5">
          <span className="flex-1 font-mono text-body-sm tracking-[0.3em] text-foreground">482 913</span>
          <SendHorizontal className="size-5 text-foreground-muted" />
        </div>
      </div>
    </div>
  );
}

/** Enterprise settings as the console shows them (no statistics). */
function PolicyCard() {
  return (
    <div className="w-full max-w-[460px] rounded-3xl bg-white p-6 text-foreground shadow-2xl" aria-hidden>
      <div className="flex items-center justify-between">
        <Logo variant="lockup" className="h-9" />
        <span className="text-overline rounded bg-navy-50 px-2 py-0.5 text-primary">CONSOLE</span>
      </div>
      <p className="mt-6 text-label text-foreground">Pages de connexion de l'entreprise</p>
      <div className="mt-3 flex flex-col gap-2">
        {["mail.ma-societe.example", "vpn.ma-societe.example", "erp.ma-societe.example"].map((domain) => (
          <span key={domain} className="flex items-center justify-between rounded-lg bg-background-subtle px-3 py-2">
            <span className="font-mono text-caption text-foreground-secondary">{domain}</span>
            <Check className="size-4 text-success" />
          </span>
        ))}
      </div>
      <div className="mt-5 flex flex-col divide-y divide-border-subtle rounded-xl border border-border-subtle">
        <div className="flex items-center justify-between px-4 py-3">
          <span className="text-body-sm text-foreground">Bloquer la saisie sur les copies</span>
          <Toggle pressed tabIndex={-1} aria-label="Bloquer" />
        </div>
        <div className="flex items-center justify-between px-4 py-3">
          <span className="text-body-sm text-foreground">Autoriser « Continuer quand même »</span>
          <Toggle pressed={false} tabIndex={-1} aria-label="Autoriser" />
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between rounded-xl bg-primary px-4 py-3">
        <span className="text-caption text-navy-100">Code d'inscription des postes</span>
        <span className="font-mono text-label tracking-[0.2em] text-white">7K4Q-2M9X</span>
      </div>
    </div>
  );
}

export function LandingAudiences() {
  const { people, business } = AUDIENCES;

  return (
    <>
      <section id="people" className="scroll-mt-20 bg-background px-6 py-16 lg:py-28">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center gap-14 lg:flex-row lg:justify-between">
          <div className="max-w-[560px] flex-1">
            <span className="text-overline text-accent-text">{people.eyebrow.toUpperCase()}</span>
            <h2 className="mt-3 text-h3 text-primary lg:text-h2">{people.title}</h2>
            <p className="mt-4 text-body-lg text-foreground-secondary">{people.body}</p>
            <Points points={people.points} />
            <a href="#download" className="text-button mt-10 inline-flex rounded-full bg-accent px-7 py-4 text-white hover:bg-accent-hover">
              {people.cta}
            </a>
          </div>
          <CodeGuardChat />
        </div>
      </section>

      <section id="business" className="relative scroll-mt-20 overflow-hidden bg-primary px-6 py-16 text-white lg:py-28">
        <IdentityWallpaper />
        <div className="relative mx-auto flex max-w-[1200px] flex-col items-center gap-14 lg:flex-row-reverse lg:justify-between">
          <div className="max-w-[560px] flex-1">
            <span className="text-overline text-orange-300">{business.eyebrow.toUpperCase()}</span>
            <h2 className="mt-3 text-h3 text-white lg:text-h2">{business.title}</h2>
            <Points points={business.points} onDark />
            <Link to="/org/auth/login" className="text-button mt-10 inline-flex rounded-full bg-white px-7 py-4 text-primary hover:bg-navy-50">
              {business.cta}
            </Link>
          </div>
          <PolicyCard />
        </div>
      </section>
    </>
  );
}
