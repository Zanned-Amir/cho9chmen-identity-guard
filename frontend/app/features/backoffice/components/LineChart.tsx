import { cn } from "@/lib/utils";
import { forwardRef } from "react";
import {
  LineChart as RechartsLineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

export interface LineChartSeries {
  dataKey: string;
  label: string;
  color: string;
}

export interface LineChartProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  data: Record<string, unknown>[];
  xAxisKey: string;
  series: LineChartSeries[];
  height?: number;
  showTooltip?: boolean;
  showLegend?: boolean;
}

export const LineChartCard = forwardRef<HTMLDivElement, LineChartProps>(
  (
    {
      title,
      data,
      xAxisKey,
      series,
      height = 280,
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

        {/* recharts has no `responsive` prop — LineChart/BarChart need a
            real pixel width/height to lay out their axes and legend, and
            without ResponsiveContainer actually measuring the parent and
            supplying one, everything collapses to a 0-size chart with its
            labels stacked on top of each other instead of positioned. This
            div only exists to give ResponsiveContainer something with a
            real height to measure ("100%" of an unsized parent resolves
            to nothing). */}
        <div style={{ width: "100%", height }}>
          <ResponsiveContainer width="100%" height="100%">
            <RechartsLineChart data={data}>
              <XAxis
                dataKey={xAxisKey}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: "var(--color-foreground-muted)" }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: "var(--color-foreground-muted)" }}
              />

              {showTooltip && (
                <Tooltip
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
                  layout="horizontal"
                  position={{ x: "70%", y: 0 }}
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 13, paddingBottom: 12 }}
                />
              )}

              {series.map((s) => (
                <Line
                  key={s.dataKey}
                  type="monotone"
                  dataKey={s.dataKey}
                  name={s.label}
                  stroke={s.color}
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 0 }}
                />
              ))}
            </RechartsLineChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  },
);

LineChartCard.displayName = "LineChartCard";
