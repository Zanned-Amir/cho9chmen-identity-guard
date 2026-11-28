import { ArrowRight, BookCheck, Brain, ListChecks } from "lucide-react";
import { cn } from "@/lib/utils";
import { PIPELINE } from "../content";

const LAYER_ICON = { registry: BookCheck, rules: ListChecks, ai: Brain } as const;
const OUTCOME_TONE = {
  safe: "bg-green-50 text-green-700",
  block: "bg-red-50 text-red-700",
  ai: "bg-amber-50 text-amber-700",
} as const;

export function LandingHowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-background-subtle px-6 py-16 lg:py-28">
      <div className="mx-auto max-w-[1200px]">
        <div className="max-w-[720px]">
          <span className="text-overline text-accent-text">COMMENT ÇA MARCHE</span>
          <h2 className="mt-3 text-h3 text-primary lg:text-h2">{PIPELINE.title}</h2>
          <p className="mt-4 text-body-lg text-foreground-secondary">{PIPELINE.intro}</p>
        </div>

        <ol className="mt-14 grid gap-4 lg:grid-cols-3 lg:gap-0">
          {PIPELINE.layers.map((layer, index) => {
            const Icon = LAYER_ICON[layer.key];
            const last = index === PIPELINE.layers.length - 1;
            return (
              <li key={layer.key} className="relative flex lg:pr-10">
                <div
                  className={cn(
                    "flex w-full flex-col rounded-3xl border p-7",
                    layer.key === "ai" ? "border-primary bg-primary text-white" : "border-border-subtle bg-white",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className={cn("text-overline", layer.key === "ai" ? "text-orange-300" : "text-foreground-muted")}>
                      {`0${index + 1}`}
                    </span>
                    <Icon className={cn("size-6", layer.key === "ai" ? "text-orange-300" : "text-primary")} aria-hidden />
                  </div>
                  <h3 className={cn("mt-8 text-h4", layer.key === "ai" ? "text-white" : "text-foreground")}>{layer.name}</h3>
                  <p className={cn("mt-3 flex-1 text-body", layer.key === "ai" ? "text-navy-100" : "text-foreground-secondary")}>
                    {layer.body}
                  </p>
                  <span className={cn("mt-6 w-fit rounded-xl px-3 py-1.5 text-label", OUTCOME_TONE[layer.tone])}>{layer.outcome}</span>
                </div>
                {!last && (
                  <span
                    className="absolute -right-1 top-1/2 z-10 hidden size-9 -translate-y-1/2 place-items-center rounded-full border border-border-subtle bg-white text-primary shadow-sm lg:right-[2px] lg:grid"
                    aria-hidden
                  >
                    <ArrowRight className="size-4" />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
