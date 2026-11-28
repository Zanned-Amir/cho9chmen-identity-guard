import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { forwardRef } from "react";

const trendVariants = cva(
  "inline-flex items-center gap-1 text-body-sm font-semibold",
  {
    variants: {
      trend: {
        up: "text-success",
        down: "text-error",
      },
    },
    defaultVariants: { trend: "up" },
  },
);

const sparklineColorMap = {
  up: "var(--color-success)",
  down: "var(--color-error)",
} as const;

export interface KPICardProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof trendVariants> {
  title: string;
  value: string;
  /** For a metric that's real but genuinely not tracked/computed yet (no
   * silent "—" or fake 0) — shown instead of `value`, at a smaller, muted
   * size so it reads as a note rather than a number. */
  emptyMessage?: string;
  /** Omit when there's no real period-over-period comparison to show
   * (e.g. a single customer's lifetime stats) — the trend row is skipped
   * entirely rather than faking a delta. */
  change?: string;
  comparisonLabel?: string;
  sparklineData?: { value: number }[];
  /** Whether the change is good news. Defaults to "up is good"; pass false
   * for a drop that should read green, like a lower cancellation rate. */
  positive?: boolean;
}

export const KPICard = forwardRef<HTMLDivElement, KPICardProps>(
  (
    {
      title,
      value,
      emptyMessage,
      change,
      trend = "up",
      comparisonLabel = "vs période précédente",
      sparklineData,
      positive,
      className,
      ...props
    },
    ref,
  ) => {
    const resolvedTrend = trend ?? "up";
    const toneTrend =
      positive === undefined ? resolvedTrend : positive ? "up" : "down";
    const strokeColor = sparklineColorMap[toneTrend];

    return (
      <div
        ref={ref}
        className={cn(
          "flex min-w-0 flex-col gap-3 rounded-2xl bg-background p-5 shadow-sm border border-border",
          className,
        )}
        {...props}
      >
        <span className="text-body-sm text-foreground-secondary">{title}</span>
        {emptyMessage ? (
          <span className="text-body-sm text-foreground-muted">{emptyMessage}</span>
        ) : (
          <span className="wrap-break-word text-h3 text-primary md:text-h2">{value}</span>
        )}

        {change && (
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span className={cn(trendVariants({ trend: toneTrend }))}>
              {resolvedTrend === "up" ? "▲" : "▼"} {change}
            </span>
            <span className="text-body-sm text-foreground-muted">
              {comparisonLabel}
            </span>
          </div>
        )}

        {sparklineData && sparklineData.length > 0 && (
          <div className="mt-auto h-12 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sparklineData}>
                <defs>
                  <linearGradient
                    id={`spark-fill-${resolvedTrend}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor={strokeColor}
                      stopOpacity={0.15}
                    />
                    <stop
                      offset="100%"
                      stopColor={strokeColor}
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={strokeColor}
                  strokeWidth={2}
                  fill={`url(#spark-fill-${resolvedTrend})`}
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    );
  },
);

KPICard.displayName = "KPICard";
