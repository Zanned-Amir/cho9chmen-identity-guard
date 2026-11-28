import { cn } from "@/lib/utils";

type LogoVariant = "lockup" | "icon" | "wordmark";
type LogoTheme = "default" | "white";

interface LogoProps {
  variant?: LogoVariant;
  theme?: LogoTheme;
  className?: string;
}

const BRAND_NAME = "Cho9chmen Identity Guard";

/**
 * Shield (protection) around the "9" of Cho9chmen, its bowl cut as a keyhole
 * (identity kept locked). Same art as public/favicon.svg and public/brand/*.svg:
 * change them together.
 */
function ShieldMark({ theme, className }: { theme: LogoTheme; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label={BRAND_NAME} className={className}>
      <path
        d="M11 5.5h26a3 3 0 0 1 3 3v12.8c0 10.7-6.6 18.7-16 22.7-9.4-4-16-12-16-22.7V8.5a3 3 0 0 1 3-3Z"
        fill={theme === "white" ? "#FFFFFF" : "#0D2853"}
      />
      <path
        fill="#F58219"
        fillRule="evenodd"
        d="M24 11a7.6 7.6 0 1 1 0 15.2A7.6 7.6 0 0 1 24 11Zm0 3.7a2.45 2.45 0 0 0-1.1 4.64l-.62 3.66h3.44l-.62-3.66A2.45 2.45 0 0 0 24 14.7Z"
      />
      <path d="M29.2 18.6v6.6c0 5.9-3.1 9.6-8.4 10.9" fill="none" stroke="#F58219" strokeWidth={4.8} />
    </svg>
  );
}

function WordMark({ theme, className }: { theme: LogoTheme; className?: string }) {
  const main = theme === "white" ? "text-white" : "text-primary";
  return (
    <span className={cn("inline-flex flex-col justify-center leading-none", className)}>
      <span className={cn("font-heading text-[20px] font-bold tracking-[-0.015em]", main)}>
        Cho<span className={theme === "white" ? "text-accent" : "text-accent-text"}>9</span>chmen
      </span>
      <span
        className={cn(
          "mt-1.5 font-heading text-[9px] font-semibold uppercase tracking-[0.2em]",
          theme === "white" ? "text-navy-100" : "text-foreground-secondary",
        )}
      >
        Identity Guard
      </span>
    </span>
  );
}

export function Logo({ variant = "lockup", theme = "default", className }: LogoProps) {
  if (variant === "icon") {
    return <ShieldMark theme={theme} className={cn("h-11 w-11", className)} />;
  }
  if (variant === "wordmark") {
    return <WordMark theme={theme} className={cn("h-11", className)} />;
  }
  return (
    <span className={cn("inline-flex h-11.5 items-center gap-2.5", className)} aria-label={BRAND_NAME}>
      <ShieldMark theme={theme} className="h-full w-auto" />
      <WordMark theme={theme} />
    </span>
  );
}
