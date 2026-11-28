import { cn } from "@/lib/utils";

export interface SegmentedControlProps {
  label?: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function SegmentedControl({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps) {
  return (
    <div className={cn("flex flex-col gap-[7px]", className)}>
      {label && (
        <span className="font-sans text-[13px] font-semibold text-primary">
          {label}
        </span>
      )}
      <div className="flex rounded-[10px] bg-background-subtle overflow-hidden">
        {options.map((option) => {
          const isActive = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              className={cn(
                "flex-1 h-[34px] flex items-center justify-center font-sans text-[13px] font-semibold transition-colors",
                isActive
                  ? "bg-white text-primary"
                  : "bg-background-subtle text-foreground-secondary",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
