import { type ReactNode } from "react";

interface IconChipProps {
  children: ReactNode;
  className?: string;
}

export function IconChip({ children, className }: IconChipProps) {
  return (
    <div
      className={`w-12 h-12 rounded-full bg-background-subtle inline-flex items-center justify-center shadow-sm ${className ?? ""}`}
    >
      {children}
    </div>
  );
}
