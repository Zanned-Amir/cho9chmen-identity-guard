import { cn } from "@/lib/utils";

const dotColors = {
  green: "bg-green-500",
  gray: "bg-gray-300",
  amber: "bg-amber-400",
  orange: "bg-orange-500",
  blue: "bg-blue-600",
  sky: "bg-sky-500",
  purple: "bg-purple-500",
} as const;

export function StatusDot({ color }: { color: keyof typeof dotColors }) {
  return (
    <span
      className={cn("inline-block h-3 w-3 rounded-full", dotColors[color])}
    />
  );
}
