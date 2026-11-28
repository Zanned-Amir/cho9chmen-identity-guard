import { cn } from "@/lib/utils";

export interface MobileStatCardProps {
  label: string;
  value: string;
  change?: string;
  trend?: "up" | "down";
  className?: string;
}

export function MobileStatCard({
  label,
  value,
  change,
  trend = "up",
  className,
}: MobileStatCardProps) {
  return (
    <div
      className={cn(
        "flex w-43 flex-col gap-1.5 rounded-[20px] border border-neutral-100 bg-white p-3.5 shadow-[0_1px_2px_rgba(13,40,83,0.04),0_4px_10px_-2px_rgba(13,40,83,0.06)]",
        className,
      )}
    >
      <p className="text-caption text-foreground-muted">{label}</p>
      <p className="text-h4 text-primary">{value}</p>
      {change && (
        <p
          className={cn(
            "text-caption font-semibold",
            trend === "up" ? "text-success" : "text-error",
          )}
        >
          {trend === "up" ? "▲" : "▼"} {change}
        </p>
      )}
    </div>
  );
}
