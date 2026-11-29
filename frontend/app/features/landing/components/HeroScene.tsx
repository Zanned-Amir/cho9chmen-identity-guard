import { AlertTriangle, Loader2, Lock, MousePointer2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "@/components/ui";
import { cn } from "@/lib/utils";

type Phase = "message" | "page" | "focus" | "checking" | "blocked";
type Lang = "aeb" | "fr" | "en";

// Durations in ms for each phase of the loop.
const TIMELINE: { phase: Phase; ms: number }[] = [
  { phase: "message", ms: 2600 },
  { phase: "page", ms: 1600 },
  { phase: "focus", ms: 1200 },
  { phase: "checking", ms: 1700 },
  { phase: "blocked", ms: 6500 },
];

const BLOCK_COPY: Record<Lang, { title: string; body: string; cta: string; skip: string; evidence: string[] }> = {
  aeb: {
    title: "Rod belek !",
    body: "Hedhi mouch page BET Bank. El adresse mouch mte3hom. Ma tekteb chay houni.",
    cta: "Odkhol lel site el s7i7",
    skip: "Nkammel 3la mas2ouliti",
    evidence: ["Logo w alwen BET Bank", "Adresse : betbank-verification.xyz", "El formulaire yab3ath l blassa okhra"],
  },
  fr: {
    title: "Attention !",
    body: "Cette page imite BET Bank, mais son adresse ne lui appartient pas. N'écrivez rien ici.",
    cta: "Aller sur le vrai site",
    skip: "Continuer quand même",
    evidence: ["Logo et couleurs copiés de BET Bank", "Adresse : betbank-verification.xyz", "Le formulaire envoie vers un autre domaine"],
  },
  en: {
    title: "Stop!",
    body: "This page copies BET Bank, but the address isn't theirs. Don't type anything here.",
    cta: "Go to the real site",
    skip: "Continue anyway",
    evidence: ["BET Bank's logo and colours", "Address: betbank-verification.xyz", "The form sends data elsewhere"],
  },
};

const LANG_LABEL: Record<Lang, string> = { aeb: "Tounsi", fr: "Français", en: "English" };

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/**
 * The product in one loop: a scam message on the computer, the fake page it opens, the click
 * in the password field, the check, and the block. Fictional brand only.
 * With reduced motion the final (blocked) frame is shown, without looping.
 */
export function HeroScene() {
  const reducedMotion = usePrefersReducedMotion();
  const [step, setStep] = useState(TIMELINE.length - 1);
  const [lang, setLang] = useState<Lang>("aeb");
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (reducedMotion || paused) return;
    const timer = setTimeout(() => setStep((s) => (s + 1) % TIMELINE.length), TIMELINE[step].ms);
    return () => clearTimeout(timer);
  }, [step, reducedMotion, paused]);

  // Start the story from the message once the page is interactive.
  useEffect(() => {
    if (!reducedMotion) setStep(0);
  }, [reducedMotion]);

  const phase = TIMELINE[step].phase;
  const copy = BLOCK_COPY[lang];
  const showPage = phase !== "message";

  return (
    <div className="relative mx-auto w-full max-w-[580px]">
      {/* The lure: a chat message on the computer (WhatsApp Web, e-mail…), shown as a desktop notification */}
      <div
        className={cn(
          "absolute -left-2 top-6 z-20 w-[270px] rounded-2xl border border-border-subtle bg-white shadow-[0_24px_60px_rgba(5,14,31,0.22)] transition-all duration-700 sm:-left-10",
          showPage ? "pointer-events-none -translate-y-4 scale-95 opacity-0" : "translate-y-0 opacity-100",
        )}
        aria-hidden
      >
        <div className="flex items-center gap-2.5 border-b border-border-subtle px-4 py-2.5">
          <span className="grid size-7 place-items-center rounded-full bg-green-50 text-label text-success">W</span>
          <div className="min-w-0">
            <p className="text-label text-foreground">Service client BET</p>
            <p className="text-caption text-foreground-muted">WhatsApp Web · 09:41</p>
          </div>
        </div>
        <div className="p-3">
          <div className="rounded-2xl rounded-tl-sm bg-background-subtle px-3 py-2 text-body-sm text-foreground">
            Compte mte3ek mbloki. Akked l'identité mte3ek tawa :
            <span className="mt-1 block break-all text-info underline">betbank-verification.xyz/login</span>
          </div>
        </div>
      </div>

      {/* Browser with the fake page */}
      <div
        className={cn(
          "relative z-10 ml-auto w-full max-w-[520px] overflow-hidden rounded-2xl border border-border-subtle bg-white shadow-[0_30px_80px_rgba(13,40,83,0.22)] transition-all duration-700",
          showPage ? "translate-y-0 opacity-100" : "translate-y-3 opacity-60",
        )}
      >
        <div className="flex items-center gap-3 border-b border-border-subtle bg-background-subtle px-4 py-3" aria-hidden>
          <div className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-red-300" />
            <span className="size-2.5 rounded-full bg-amber-300" />
            <span className="size-2.5 rounded-full bg-green-300" />
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-white px-3 py-1.5">
            <Lock className="size-3.5 shrink-0 text-foreground-muted" />
            <span className="truncate text-caption text-foreground-secondary">
              betbank-<span className="text-error">verification.xyz</span>/login
            </span>
          </div>
        </div>

        <div className="relative h-[400px]">
          {/* The clone (fictional brand, marked DEMO) */}
          <div className="flex h-full flex-col items-center justify-center gap-3 bg-[#F4F7FB] p-8" aria-hidden>
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-lg bg-[#1F4E8C] text-label text-white">B</span>
              <span className="text-h4 text-[#1F4E8C]">BET Bank</span>
              <span className="text-overline rounded bg-neutral-200 px-1.5 py-0.5 text-foreground-secondary">DEMO</span>
            </div>
            <p className="text-body-sm text-foreground-secondary">Connexion à votre espace client</p>
            <div className="h-10 w-64 rounded-lg border border-border bg-white px-3 py-2 text-caption text-foreground-muted">Identifiant</div>
            <div
              className={cn(
                "relative h-10 w-64 rounded-lg border bg-white px-3 py-2 text-caption text-foreground-muted transition-colors",
                phase === "focus" || phase === "checking" ? "border-info ring-2 ring-info/25" : "border-border",
              )}
            >
              Mot de passe
              {phase === "focus" && <span className="ml-0.5 inline-block h-3.5 w-px animate-pulse bg-foreground align-middle" />}
              <MousePointer2
                className={cn(
                  "absolute size-5 fill-white text-foreground transition-all duration-700",
                  phase === "page" ? "right-[-60px] top-[60px]" : "right-6 top-5",
                  showPage && phase !== "blocked" ? "opacity-100" : "opacity-0",
                )}
              />
            </div>
            <div className="h-10 w-64 rounded-lg bg-[#1F4E8C]" />
          </div>

          {/* "Checking" bar */}
          <div
            className={cn(
              "absolute inset-x-4 top-4 flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 shadow-md transition-all duration-300",
              phase === "checking" ? "translate-y-0 opacity-100" : "-translate-y-3 opacity-0",
            )}
            aria-hidden={phase !== "checking"}
          >
            <Loader2 className="size-4 animate-spin text-warning" />
            <Logo variant="icon" className="size-5" />
            <span className="text-label text-foreground">Cho9chmen vérifie cette page…</span>
          </div>

          {/* Block screen */}
          <div
            className={cn(
              "absolute inset-0 grid place-items-center bg-primary/90 p-4 transition-opacity duration-500",
              phase === "blocked" ? "opacity-100" : "pointer-events-none opacity-0",
            )}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            <div className="w-full max-w-[370px] overflow-hidden rounded-2xl bg-white shadow-xl">
              <div className="flex items-center gap-2 bg-error px-4 py-3 text-white">
                <AlertTriangle className="size-5 shrink-0" aria-hidden />
                <span className="whitespace-nowrap text-title">{copy.title}</span>
              </div>
              <div
                className="flex items-center gap-1 border-b border-border-subtle px-4 py-2"
                role="group"
                aria-label="Langue de l'explication"
              >
                {(Object.keys(LANG_LABEL) as Lang[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLang(key)}
                    aria-pressed={lang === key}
                    className={cn(
                      "rounded-full px-2.5 py-1 transition-colors",
                      lang === key ? "bg-primary text-white" : "text-foreground-secondary hover:bg-background-subtle",
                    )}
                  >
                    <span className="text-caption">{LANG_LABEL[key]}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-3 p-4">
                <div className="flex items-start gap-3">
                  <Logo variant="icon" className="size-9 shrink-0" />
                  <p className="text-body-sm text-foreground">{copy.body}</p>
                </div>
                <ul className="flex flex-col gap-1.5 rounded-xl bg-background-subtle p-3">
                  {copy.evidence.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-caption text-foreground-secondary">
                      <X className="size-3.5 shrink-0 text-error" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
                <span className="text-button rounded-lg bg-primary px-4 py-2.5 text-center text-white">{copy.cta}</span>
                <span className="text-center text-caption text-foreground-muted underline">{copy.skip}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Step indicator */}
      <ol className="mt-5 flex justify-end gap-1.5" aria-label="Étapes de la démonstration">
        {TIMELINE.map((item, index) => (
          <li key={item.phase}>
            <button
              type="button"
              aria-label={`Étape ${index + 1}`}
              aria-current={index === step}
              onClick={() => setStep(index)}
              className={cn("h-1.5 rounded-full transition-all", index === step ? "w-8 bg-accent" : "w-3 bg-border hover:bg-border-strong")}
            />
          </li>
        ))}
      </ol>
    </div>
  );
}
