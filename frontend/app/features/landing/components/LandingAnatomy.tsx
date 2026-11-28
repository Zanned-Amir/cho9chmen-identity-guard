import { Lock, ShieldX } from "lucide-react";
import { cn } from "@/lib/utils";
import { ANATOMY, PROMISES } from "../content";

/** Numbered pin placed on the mock page; matches the clue list. */
function Pin({ n, className }: { n: number; className: string }) {
  return (
    <span
      className={cn(
        "absolute z-10 grid size-7 place-items-center rounded-full bg-error text-label text-white shadow-[0_0_0_5px_rgba(229,72,77,0.18)]",
        className,
      )}
      aria-hidden
    >
      {n}
    </span>
  );
}

/** The clone the clues point at (fictional brand, marked DEMO). */
function FakePage() {
  return (
    <div className="relative" aria-hidden>
      <Pin n={1} className="-right-3 top-2.5" />
      <div className="overflow-hidden rounded-2xl border border-border-subtle bg-white shadow-[0_24px_70px_rgba(13,40,83,0.14)]">
        <div className="relative flex items-center gap-3 border-b border-border-subtle bg-background-subtle px-4 py-3">
          <div className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-neutral-300" />
            <span className="size-2.5 rounded-full bg-neutral-300" />
            <span className="size-2.5 rounded-full bg-neutral-300" />
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-red-300 bg-red-50 px-3 py-1.5">
            <Lock className="size-3.5 shrink-0 text-foreground-muted" />
            <span className="truncate text-caption text-foreground">
              betbank-<span className="font-semibold text-error">verification.xyz</span>/login
            </span>
          </div>
        </div>

        {/* The clone uses the fictional brand's own colours, not ours. */}
        <div className="flex flex-col items-center gap-4 bg-[#F4F7FB] px-8 pb-10 pt-6">
          <div className="relative w-full rounded-lg bg-amber-50 px-3 py-2 text-center text-caption text-[#8A5A00]">
            Votre compte sera suspendu dans 24 h. Confirmez vos informations.
            <Pin n={4} className="-left-3 -top-3" />
          </div>
          <div className="relative flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-lg bg-[#1F4E8C] text-label text-white">B</span>
            <span className="text-h4 text-[#1F4E8C]">BET Bank</span>
            <span className="text-overline rounded bg-neutral-200 px-1.5 py-0.5 text-foreground-secondary">DEMO</span>
            <Pin n={2} className="-right-9 -top-2" />
          </div>
          <div className="relative flex w-full max-w-[290px] flex-col gap-2.5">
            <div className="h-10 rounded-lg border border-border bg-white px-3 py-2.5 text-caption text-foreground-muted">Identifiant</div>
            <div className="h-10 rounded-lg border border-border bg-white px-3 py-2.5 text-caption text-foreground-muted">Mot de passe</div>
            <div className="grid h-10 place-items-center rounded-lg bg-[#1F4E8C] text-label text-white">Se connecter</div>
            <span className="text-center font-mono text-[11px] text-foreground-muted">action → collect-data.xyz/submit</span>
            <Pin n={3} className="-right-3 top-[86px]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingAnatomy() {
  return (
    <section id="features" className="scroll-mt-20 bg-background px-6 py-16 lg:py-28">
      <div className="mx-auto max-w-[1200px]">
        <div className="max-w-[720px]">
          <span className="text-overline text-accent-text">{ANATOMY.eyebrow.toUpperCase()}</span>
          <h2 className="mt-3 text-h3 text-primary lg:text-h2">{ANATOMY.title}</h2>
          <p className="mt-4 text-body-lg text-foreground-secondary">{ANATOMY.intro}</p>
        </div>

        <div className="mt-14 grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <FakePage />
          <div>
            <ol className="flex flex-col">
              {ANATOMY.clues.map((clue, index) => (
                <li key={clue.title} className="flex gap-4 border-b border-border-subtle py-5 first:pt-0">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-red-50 text-label text-error">{index + 1}</span>
                  <div>
                    <h3 className="text-h4 text-foreground">{clue.title}</h3>
                    <p className="mt-1.5 text-body text-foreground-secondary">{clue.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-6 flex items-start gap-3 rounded-2xl bg-primary px-5 py-4 text-body text-white">
              <ShieldX className="mt-0.5 size-5 shrink-0 text-red-300" aria-hidden />
              {ANATOMY.verdict}
            </p>
          </div>
        </div>

        <div className="mt-20 grid gap-x-10 gap-y-8 border-t border-border-subtle pt-12 md:grid-cols-3">
          {PROMISES.map((promise) => (
            <div key={promise.title}>
              <h3 className="text-h4 text-primary">{promise.title}</h3>
              <p className="mt-2 text-body text-foreground-secondary">{promise.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
