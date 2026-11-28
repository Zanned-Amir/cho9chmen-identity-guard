import { Check, Lock, X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PIPELINE } from "../content";

const OUTCOME_DOT = { safe: "bg-success", block: "bg-error", ai: "bg-warning" } as const;

/** A tiny address bar, as the user would see it. */
function AddressBar({ children, tone }: { children: ReactNode; tone: "safe" | "bad" }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg border bg-white px-3 py-2 font-mono text-[13px] text-foreground",
        tone === "safe" ? "border-border" : "border-red-300",
      )}
    >
      <Lock className="size-3.5 shrink-0 text-foreground-muted" aria-hidden />
      <span className="truncate">{children}</span>
    </div>
  );
}

function Note({ children, tone }: { children: ReactNode; tone: "safe" | "bad" | "muted" }) {
  return (
    <li className="flex items-start gap-2 text-body-sm">
      {tone === "safe" && <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />}
      {tone === "bad" && <X className="mt-0.5 size-4 shrink-0 text-error" aria-hidden />}
      {tone === "muted" && <span className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground-muted" aria-hidden />}
      <span className={tone === "muted" ? "text-foreground-secondary" : "text-foreground"}>{children}</span>
    </li>
  );
}

/** What each check actually looks at, on fictional DEMO addresses. */
const SPECIMENS: Record<(typeof PIPELINE.layers)[number]["key"], ReactNode> = {
  registry: (
    <>
      <AddressBar tone="safe">
        betbank.example<span className="text-foreground-muted">/connexion</span>
      </AddressBar>
      <ul className="mt-4 flex flex-col gap-2">
        <Note tone="safe">Domaine inscrit au registre de BET Bank</Note>
        <Note tone="muted">Aucune analyse, aucune interruption</Note>
      </ul>
    </>
  ),
  rules: (
    <>
      <AddressBar tone="bad">
        <mark className="rounded-sm bg-red-50 px-0.5 text-red-700">betbank-verification</mark>
        <mark className="rounded-sm bg-red-50 px-0.5 text-red-700">.xyz</mark>
        <span className="text-foreground-muted">/login</span>
      </AddressBar>
      <ul className="mt-4 flex flex-col gap-2">
        <Note tone="bad">Nom sosie d'une marque protégée</Note>
        <Note tone="bad">Extension inhabituelle pour une banque</Note>
        <Note tone="bad">Formulaire envoyé vers collect-data.xyz</Note>
      </ul>
    </>
  ),
  ai: (
    <>
      <AddressBar tone="bad">secure-auth-gateway.net/s</AddressBar>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-body-sm">
        <dt className="text-foreground-secondary">La page affiche</dt>
        <dd className="text-foreground">le logo et les couleurs de BET Bank</dd>
        <dt className="text-foreground-secondary">Elle se trouve sur</dt>
        <dd className="text-foreground">un domaine absent du registre</dd>
      </dl>
      <p className="mt-3 flex items-center gap-2 text-label text-red-700">
        <X className="size-4" aria-hidden /> Marque ≠ adresse : bloquée
      </p>
    </>
  ),
};

export function LandingHowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-background-subtle px-6 py-16 lg:py-28">
      <div className="mx-auto max-w-[1200px]">
        <div className="max-w-[720px]">
          <span className="text-overline text-accent-text">COMMENT ÇA MARCHE</span>
          <h2 className="mt-3 text-h3 text-primary lg:text-h2">{PIPELINE.title}</h2>
          <p className="mt-4 text-body-lg text-foreground-secondary">{PIPELINE.intro}</p>
        </div>

        <ol className="relative mt-14 grid gap-10 lg:grid-cols-3 lg:gap-8">
          {/* The order matters: a line ties the three checks together on large screens. */}
          <span className="absolute left-0 right-0 top-[15px] hidden h-px bg-border lg:block" aria-hidden />
          {PIPELINE.layers.map((layer, index) => (
            <li key={layer.key} className="relative flex flex-col">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "relative grid size-8 place-items-center rounded-full text-label",
                    layer.key === "ai" ? "bg-primary text-white" : "border border-border bg-white text-primary",
                  )}
                >
                  {index + 1}
                </span>
                <span className="relative bg-background-subtle pr-3 text-caption text-foreground-secondary">{layer.timing}</span>
              </div>

              <h3 className="mt-6 text-h4 text-foreground">{layer.name}</h3>
              <p className="mt-2 text-body text-foreground-secondary">{layer.body}</p>

              <div className="mt-6 flex-1 rounded-2xl border border-border-subtle bg-white p-5 shadow-[0_1px_2px_rgba(13,40,83,0.04)]">
                {SPECIMENS[layer.key]}
              </div>

              <p className="mt-4 flex items-center gap-2 text-label text-foreground">
                <span className={cn("size-2 rounded-full", OUTCOME_DOT[layer.tone])} aria-hidden />
                {layer.outcome}
              </p>
            </li>
          ))}
        </ol>
        <p className="mt-10 text-caption text-foreground-muted">
          Adresses fictives (marque DEMO). Durées : médianes mesurées sur notre jeu de test gelé, voir eval/results.md.
        </p>
      </div>
    </section>
  );
}
