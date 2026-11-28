import { Check } from "lucide-react";

type StepState = "done" | "active" | "todo";

interface StepNodeProps {
  state: StepState;
  index: number;
}

function StepNode({ state, index }: StepNodeProps) {
  const base =
    "w-8.5 h-8.5 rounded-full flex items-center justify-center text-sm font-sans";

  if (state === "done") {
    return (
      <div className={`${base} bg-primary`}>
        <Check className="h-4.5 w-4.5 stroke-[1.6] text-neutral-100" />
      </div>
    );
  }

  if (state === "active") {
    return (
      <div className={`${base} bg-accent text-white font-medium`}>{index}</div>
    );
  }

  return (
    <div
      className={`${base} border border-border-strong bg-white text-foreground-secondary`}
    >
      {index}
    </div>
  );
}

interface StepperProps {
  steps: string[];
  currentStep: number; // 0-indexed
  className?: string;
}

export function Stepper({ steps, currentStep, className }: StepperProps) {
  function getState(index: number): StepState {
    if (index < currentStep) return "done";
    if (index === currentStep) return "active";
    return "todo";
  }

  return (
    <div className={`flex items-center gap-3 ${className ?? ""}`}>
      {steps.map((step, i) => (
        <div key={step} className="flex items-center gap-3">
          <StepNode state={getState(i)} index={i + 1} />
          {i < steps.length - 1 && (
            <div
              className={`h-0.5 w-8 rounded-full ${i < currentStep ? "bg-primary" : "bg-border"}`}
            />
          )}
        </div>
      ))}
    </div>
  );
}
