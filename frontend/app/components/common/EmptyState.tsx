import { type ReactNode } from "react";
import { IconChip } from "@/components/ui/icon-chip";
import { Button, type ButtonProps } from "@/components/ui/button";

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
    variant?: ButtonProps["variant"];
  };
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl p-8">
      <IconChip className="w-[67px] h-[67px]">{icon}</IconChip>
      <h3 className="text-h4 text-foreground">{title}</h3>
      <p className="text-body text-foreground-muted text-center">
        {description}
      </p>
      {action && (
        <Button variant={action.variant ?? "primary"} onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}
