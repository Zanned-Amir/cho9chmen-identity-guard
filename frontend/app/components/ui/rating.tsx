import { StarIcon } from "./star-icon";

type RatingSize = "sm" | "md" | "lg";

interface RatingProps {
  value?: number;
  max?: number;
  count?: number;
  size?: RatingSize;
  /** "stars" is the default five-star row. "text" is the compact
   * "4,8/5 · 214 avis" line Figma uses on the list-style product row
   * (node 1641:55972 "rangée liste") instead of star icons — same
   * `value`/`count` data, just a different, denser presentation. */
  variant?: "stars" | "text";
  className?: string;
}

export function Rating({
  value = 4,
  max = 5,
  count,
  size = "md",
  variant = "stars",
  className,
}: RatingProps) {
  if (variant === "text") {
    // `value`/`count` can arrive as numeric strings (TypeORM serializes
    // decimal/count columns as strings over the API) — the star variant
    // below never noticed, since `i < value` coerces fine, but
    // `.toFixed` needs a real number.
    const numericValue = Number(value) || 0;
    const numericCount = Number(count) || 0;

    return (
      // truncate, not wrap: this is one short line, and in the narrow
      // column of a list card it was breaking into "0,0/5 ·" / "avis" /
      // "vérifiés", three lines tall for eleven characters of text.
      <span
        className={`block truncate text-caption text-foreground-muted ${className ?? ""}`}
      >
        {numericValue.toFixed(1).replace(".", ",")}/{max} ·{" "}
        {numericCount > 0 ? `${numericCount} avis` : "avis vérifiés"}
      </span>
    );
  }

  const starSize = size === "sm" ? "sm" : size === "lg" ? "lg" : "md";
  const gap = size === "sm" ? "gap-0.5" : "gap-0.5";
  const textClass =
    size === "sm"
      ? "text-xs text-foreground-muted"
      : size === "lg"
        ? "text-sm text-foreground-muted"
        : "text-xs text-foreground-muted";

  return (
    <div className={`inline-flex items-center gap-1.5 ${className ?? ""}`}>
      <div className={`flex items-center ${gap}`}>
        {Array.from({ length: max }, (_, i) => (
          <StarIcon
            key={i}
            size={starSize}
            fill={i < value ? "full" : "empty"}
          />
        ))}
      </div>
      {count !== undefined && (
        <span className={`font-sans ${textClass}`}>({count})</span>
      )}
    </div>
  );
}
