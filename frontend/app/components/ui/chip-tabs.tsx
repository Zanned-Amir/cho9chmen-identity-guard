import { useState, type ComponentType, type SVGProps } from "react";
import { cn } from "@/lib/utils";
import { Chip } from "./chip";

export interface Tab {
  label: string;
  value: string;
  /** Shown after the label; omitted while unknown. */
  count?: number;
  /** Shown before the label. */
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
}

export interface ChipTabsProps {
  tabs: Tab[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}

function ChipTabs({
  tabs,
  defaultValue,
  value: controlledValue,
  onValueChange,
  className,
}: ChipTabsProps) {
  const [internalValue, setInternalValue] = useState(
    defaultValue ?? tabs[0]?.value ?? "",
  );

  const value = controlledValue ?? internalValue;

  function handleSelect(tabValue: string) {
    if (controlledValue === undefined) {
      setInternalValue(tabValue);
    }
    onValueChange?.(tabValue);
  }

  return (
    <div className={cn("flex flex-wrap gap-2", className)} role="listbox">
      {tabs.map((tab) => (
        <Chip
          key={tab.value}
          selected={value === tab.value}
          onClick={() => handleSelect(tab.value)}
          count={tab.count}
        >
          {tab.icon && <tab.icon aria-hidden className="mr-1.5 size-4 shrink-0" />}
          {tab.label}
        </Chip>
      ))}
    </div>
  );
}

export { ChipTabs };
