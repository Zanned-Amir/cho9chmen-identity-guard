import { cn } from "@/lib/utils";
import { forwardRef } from "react";
import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  Rectangle,
  ResponsiveContainer,
} from "recharts";

export interface BarChartDataItem {
  label: string;
  value: number;
  highlighted?: boolean;
}

export interface BarChartProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  legendLabel?: string;
  data: BarChartDataItem[];
  height?: number;
  barColor?: string;
  highlightColor?: string;
  barRadius?: number;
  showTooltip?: boolean;
  showLegend?: boolean;
}

interface CustomBarShapeProps {
  fill?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: BarChartDataItem;
  barColor: string;
  highlightColor: string;
  barRadius: number;
}

function CustomBarShape({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  payload,
  barColor,
  highlightColor,
  barRadius,
}: CustomBarShapeProps) {
  const fill = payload?.highlighted ? highlightColor : barColor;

  return (
    <Rectangle
      x={x}
      y={y}
      width={width}
      height={height}
      radius={[barRadius, barRadius, 0, 0]}
      fill={fill}
    />
  );
}

export const BarChartCard = forwardRef<HTMLDivElement, BarChartProps>(
  (
    {
      title,
      legendLabel = "Commandes",
      data,
      height = 280,
      barColor = "var(--color-primary)",
      highlightColor = "var(--color-accent)",
      barRadius = 6,
      showTooltip = true,
      showLegend = true,
      className,
      ...props
    },
    ref,
  ) => {
    return (
      <div
        ref={ref}
        className={cn(
          "rounded-2xl border border-border bg-background p-6 shadow-sm",
          className,
        )}
        {...props}
      >
        <h3 className="mb-4 text-h4 text-primary">{title}</h3>

        {/* recharts has no `responsive` prop — BarChart/LineChart need a
            real pixel width/height to lay out their axes and legend, and
            without ResponsiveContainer actually measuring the parent and
            supplying one, everything collapses to a 0-size chart with its
            labels stacked on top of each other instead of positioned. This
            div only exists to give ResponsiveContainer something with a
            real height to measure ("100%" of an unsized parent resolves
            to nothing). */}
        <div style={{ width: "100%", height }}>
          <ResponsiveContainer width="100%" height="100%">
            <RechartsBarChart data={data} barCategoryGap="20%">
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: "var(--color-foreground-muted)" }}
              />
              <YAxis hide />

              {showTooltip && (
                <Tooltip
                  cursor={{ fill: "transparent" }}
                  contentStyle={{
                    borderRadius: "0.75rem",
                    border: "1px solid var(--color-border)",
                    boxShadow: "0 4px 12px rgba(0,0,0,.08)",
                    fontSize: 14,
                  }}
                />
              )}

              {showLegend && (
                <Legend
                  verticalAlign="top"
                  align="right"
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 13, paddingBottom: 12 }}
                />
              )}

              <Bar
                dataKey="value"
                name={legendLabel}
                shape={(shapeProps) => (
                  <CustomBarShape
                    {...shapeProps}
                    barColor={barColor}
                    highlightColor={highlightColor}
                    barRadius={barRadius}
                  />
                )}
              />
            </RechartsBarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  },
);

BarChartCard.displayName = "BarChartCard";
