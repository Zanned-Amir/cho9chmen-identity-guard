import { cn } from "@/lib/utils";
import { forwardRef, useMemo, useState } from "react";
import { PieChart, Pie, Sector, Tooltip } from "recharts";

export interface DonutChartSegment {
  label: string;
  value: number;
  color: string;
}

export interface DonutChartProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  segments: DonutChartSegment[];
  centerValue?: string;
  centerLabel?: string;
  height?: number;
  innerRadius?: number;
  outerRadius?: number;
  showTooltip?: boolean;
}

const CHART_COLORS = [
  "var(--color-primary)",
  "var(--color-accent)",
  "var(--color-foreground-muted)",
];

interface PieShapeProps {
  cx?: number;
  cy?: number;
  innerRadius?: number;
  outerRadius?: number;
  startAngle?: number;
  endAngle?: number;
  payload?: DonutChartSegment;
  index?: number;
}

interface InteractivePieShapeProps extends PieShapeProps {
  active?: boolean;
}

function InteractivePieShape({
  cx = 0,
  cy = 0,
  innerRadius = 0,
  outerRadius = 0,
  startAngle = 0,
  endAngle = 0,
  payload,
  index = 0,
  active = false,
}: InteractivePieShapeProps) {
  const fill = payload?.color || CHART_COLORS[index % CHART_COLORS.length];

  return (
    <Sector
      cx={cx}
      cy={cy}
      innerRadius={innerRadius}
      outerRadius={active ? outerRadius + 8 : outerRadius}
      startAngle={startAngle}
      endAngle={endAngle}
      fill={fill}
      stroke="none"
    />
  );
}

export const DonutChartCard = forwardRef<HTMLDivElement, DonutChartProps>(
  (
    {
      title,
      segments,
      centerValue,
      centerLabel,
      height = 320,
      innerRadius = 70,
      outerRadius = 100,
      showTooltip = true,
      className,
      ...props
    },
    ref,
  ) => {
    const [activeIndex, setActiveIndex] = useState<number | null>(null);

    const total = useMemo(
      () => segments.reduce((sum, segment) => sum + segment.value, 0),
      [segments],
    );

    const activeSegment =
      activeIndex !== null ? segments[activeIndex] : undefined;

    const activePercent =
      activeSegment && total > 0
        ? Math.round((activeSegment.value / total) * 100)
        : 0;

    const resolvedCenterValue = activeSegment
      ? `${activePercent}%`
      : (centerValue ?? total.toString());

    const resolvedCenterLabel = activeSegment
      ? activeSegment.label
      : (centerLabel ?? "Total");

    return (
      <div
        ref={ref}
        className={cn(
          "rounded-2xl border border-border bg-background p-6 shadow-sm",
          className,
        )}
        {...props}
      >
        <h3 className="mb-6 text-h4 text-primary">{title}</h3>

        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-8">
          <div
            className="relative mx-auto"
            style={{
              width: height,
              height: height,
              maxWidth: 320,
              maxHeight: 320,
            }}
          >
            <PieChart responsive style={{ width: "100%", height: "100%" }}>
              {showTooltip && (
                <Tooltip
                  formatter={(value, _name, item) => {
                    const segment = item?.payload as
                      DonutChartSegment | undefined;
                    const numericValue =
                      typeof value === "number" ? value : Number(value ?? 0);
                    const pct =
                      total > 0 ? Math.round((numericValue / total) * 100) : 0;

                    return [`${numericValue} (${pct}%)`, segment?.label ?? ""];
                  }}
                  contentStyle={{
                    borderRadius: "0.75rem",
                    border: "1px solid var(--color-border)",
                    boxShadow: "0 4px 12px rgba(0,0,0,.08)",
                    fontSize: 14,
                  }}
                />
              )}

              <Pie
                data={segments}
                dataKey="value"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius={innerRadius}
                outerRadius={outerRadius}
                startAngle={90}
                endAngle={-270}
                paddingAngle={0}
                stroke="none"
                onMouseEnter={(_, index) => setActiveIndex(index)}
                onMouseLeave={() => setActiveIndex(null)}
                shape={(shapeProps) => (
                  <InteractivePieShape
                    {...shapeProps}
                    active={shapeProps.index === activeIndex}
                  />
                )}
              />
            </PieChart>

            {(resolvedCenterValue || resolvedCenterLabel) && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                {resolvedCenterValue && (
                  <span className="text-h3 text-foreground md:text-h2">
                    {resolvedCenterValue}
                  </span>
                )}
                {resolvedCenterLabel && (
                  <span className="max-w-[140px] text-body-sm text-foreground-muted">
                    {resolvedCenterLabel}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-4">
            {segments.map((segment, index) => {
              const pct =
                total > 0 ? Math.round((segment.value / total) * 100) : 0;
              const isActive = activeIndex === index;

              return (
                <button
                  key={index}
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                  className={cn(
                    "flex items-center justify-between gap-4 rounded-lg px-2 py-1 text-left transition-colors",
                    isActive && "bg-background-subtle",
                  )}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          segment.color ||
                          CHART_COLORS[index % CHART_COLORS.length],
                      }}
                    />
                    <span className="text-body-md text-foreground-secondary">
                      {segment.label}
                    </span>
                  </span>

                  <span className="text-body-md font-semibold text-foreground">
                    {pct}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  },
);

DonutChartCard.displayName = "DonutChartCard";
