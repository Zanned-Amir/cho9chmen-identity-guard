import { Check, KeyRound, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { IdentityWallpaper } from "@/components/common/IdentityWallpaper";
import { Logo } from "@/components/ui";
import { cn } from "@/lib/utils";

export type AuthSpace = "backoffice" | "enterprise";

const PANEL_COPY: Record<AuthSpace, { eyebrow: string; heading: string; body: string }> = {
  backoffice: {
    eyebrow: "Administration",
    heading: "Le registre qui sait quelles pages sont vraies.",
    body: "Marques protégées, politique du bouclier, équipe : tout ce qui décide si une saisie est bloquée passe par ici.",
  },
  enterprise: {
    eyebrow: "Console entreprise",
    heading: "Vos pages de connexion ne seront plus copiées impunément.",
    body: "Déclarez vos webmail, VPN et ERP : leurs copies sont bloquées sur les postes de vos employés, et vous ne voyez que des chiffres, jamais leur navigation.",
  },
};

const DOTS = "bg-[radial-gradient(var(--color-border)_1.2px,transparent_1.2px)] bg-size-[18px_18px]";

/** Brand mark with rings and three verdict cards that float around it. */
function AuthIllustration() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[420px]" aria-hidden>
      <svg viewBox="0 0 400 400" className="absolute inset-0 size-full">
        <g fill="none" stroke="#FFFFFF" strokeOpacity="0.1" strokeWidth="1.5">
          {[70, 110, 150, 190].map((r) => (
            <circle key={r} cx="200" cy="200" r={r} />
          ))}
        </g>
        <circle cx="200" cy="200" r="70" fill="#FFFFFF" fillOpacity="0.06" />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <Logo variant="icon" theme="white" className="size-32 drop-shadow-[0_12px_30px_rgba(0,0,0,0.35)]" />
      </div>

      <div className="absolute left-0 top-[6%] flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-xl motion-safe:animate-float">
        <span className="grid size-7 place-items-center rounded-full bg-green-50 text-success">
          <Check className="size-4" />
        </span>
        <div>
          <p className="text-label text-foreground">betbank.example</p>
          <p className="text-caption text-foreground-secondary">Site officiel</p>
        </div>
      </div>

      <div
        className="absolute right-0 top-[71%] flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-xl motion-safe:animate-float"
        style={{ animationDelay: "1.6s" }}
      >
        <span className="grid size-7 place-items-center rounded-full bg-red-50 text-error">
          <ShieldAlert className="size-4" />
        </span>
        <div>
          <p className="text-label text-foreground">betbank-verification.xyz</p>
          <p className="text-caption text-foreground-secondary">Imitation bloquée</p>
        </div>
      </div>

      <div
        className="absolute bottom-[2%] left-[6%] flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-xl motion-safe:animate-float"
        style={{ animationDelay: "3.2s" }}
      >
        <span className="grid size-7 place-items-center rounded-full bg-amber-50 text-warning">
          <KeyRound className="size-4" />
        </span>
        <div>
          <p className="text-label text-foreground">Code reçu par SMS</p>
          <p className="text-caption text-foreground-secondary">Gardé sur l'appareil</p>
        </div>
      </div>
    </div>
  );
}

function AuthBrandPanel({ space }: { space: AuthSpace }) {
  const copy = PANEL_COPY[space];
  return (
    <aside className="relative hidden w-[46%] max-w-[720px] shrink-0 flex-col justify-between overflow-hidden bg-primary p-12 text-white lg:flex">
      <IdentityWallpaper />
      <Link to="/" aria-label="Accueil Cho9chmen" className="relative w-fit">
        <Logo variant="lockup" theme="white" />
      </Link>
      <div className="relative py-8">
        <AuthIllustration />
      </div>
      <div className="relative max-w-[460px]">
        <p className="text-overline uppercase text-orange-300">{copy.eyebrow}</p>
        <p className="mt-3 text-h3 text-white xl:text-h2">{copy.heading}</p>
        <p className="mt-4 text-body-lg text-navy-100">{copy.body}</p>
      </div>
    </aside>
  );
}

/**
 * Sign-in layout shared by the platform backoffice and the enterprise
 * console: the brand panel on the left, the form on a dotted background on the right.
 * The panel hides below `lg`, where the logo moves above the form.
 */
export function AuthSplitLayout({ space, children }: { space: AuthSpace; children: ReactNode }) {
  return (
    <div className="flex h-screen overflow-hidden bg-background-subtle">
      <AuthBrandPanel space={space} />
      <div className={cn("flex min-w-0 flex-1 flex-col overflow-y-auto", DOTS)}>
        <header className="flex items-center justify-between px-6 py-5 lg:hidden">
          <Link to="/" aria-label="Accueil Cho9chmen">
            <Logo variant="lockup" className="h-10" />
          </Link>
        </header>
        <main className="grid flex-1 place-items-center px-4 pb-12 pt-4 lg:py-12">{children}</main>
        <footer className="px-6 pb-6 text-center text-caption text-foreground-muted lg:text-end">
          © {new Date().getFullYear()} Cho9chmen Identity Guard
        </footer>
      </div>
    </div>
  );
}
