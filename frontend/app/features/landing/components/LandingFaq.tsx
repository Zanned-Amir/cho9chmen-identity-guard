import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { FAQ } from "../content";

export function LandingFaq() {
  const [openKey, setOpenKey] = useState<string | null>(FAQ[0].key);

  return (
    <section id="faq" className="scroll-mt-20 bg-background-subtle px-6 pb-[260px] pt-16 lg:pt-28">
      <div className="mx-auto max-w-[1000px]">
        <h2 className="text-h3 text-primary lg:text-h2">Questions fréquentes</h2>
        <div className="mt-10">
          {FAQ.map(({ key, question, answer }) => {
            const isOpen = openKey === key;
            return (
              <div key={key} className="border-b border-border py-6">
                <h3>
                  <button
                    type="button"
                    id={`faq-${key}`}
                    aria-expanded={isOpen}
                    aria-controls={`faq-${key}-answer`}
                    onClick={() => setOpenKey(isOpen ? null : key)}
                    className="flex w-full items-start justify-between gap-4 text-start"
                  >
                    <span className={`text-h4 ${isOpen ? "text-accent-text" : "text-foreground"}`}>{question}</span>
                    <span className={`grid size-10 shrink-0 place-items-center rounded-full ${isOpen ? "bg-accent text-white" : "bg-white text-primary"}`}>
                      {isOpen ? <Minus className="size-5" aria-hidden /> : <Plus className="size-5" aria-hidden />}
                    </span>
                  </button>
                </h3>
                {isOpen && (
                  <p id={`faq-${key}-answer`} role="region" aria-labelledby={`faq-${key}`} className="mt-3 max-w-[880px] pe-14 text-body text-foreground-secondary">
                    {answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
