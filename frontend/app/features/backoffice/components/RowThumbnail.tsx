import { AppImage } from "@/components/common/AppImage";
import { cn } from "@/lib/utils";

/**
 * The picture beside a name in a backoffice table row.
 *
 * One component so every table shows it the same way. Products used a
 * 56px rounded square while inventory, stock movements, brands and the
 * trash pages used a 32px circle, and categories a 40px square — the same
 * kind of row at three sizes, and the circle too small to recognise a
 * product from.
 *
 * A rounded square rather than a circle because these are photos of
 * things, not people: a circular crop cuts the corners of a product shot
 * and most of a logo.
 */
export function RowThumbnail({
  src,
  alt,
  fit = "cover",
  className,
}: {
  src?: string | null;
  alt?: string;
  /** "contain" for logos, which are not meant to be cropped. */
  fit?: "cover" | "contain";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "size-14 shrink-0 overflow-hidden rounded-lg border border-border-subtle bg-background-subtle",
        className,
      )}
    >
      <AppImage
        src={src ?? undefined}
        alt={alt ?? ""}
        className={cn(
          "h-full w-full",
          fit === "contain" ? "object-contain p-1.5" : "object-cover",
        )}
      />
    </div>
  );
}
