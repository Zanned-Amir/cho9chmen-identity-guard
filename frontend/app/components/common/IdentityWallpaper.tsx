import { useId } from "react";
import { cn } from "@/lib/utils";

interface IdentityWallpaperProps {
  className?: string;
  /** "navy" covers the area with the brand navy; "light" is a faint pattern on white. */
  tone?: "navy" | "light";
  /** Fade the pattern out toward the left, so text placed there stays on a clean background. */
  fadeLeft?: boolean;
}

const FADE_LEFT = "linear-gradient(90deg, transparent 0%, transparent 35%, #000 70%)";

/**
 * Decorative SVG wallpaper: a navy field with a repeating pattern of
 * identity motifs (fingerprint, ID card, password field, key), plus two soft glows. Purely visual
 * (aria-hidden), positioned to cover its relative parent.
 */
export function IdentityWallpaper({ className, tone = "navy", fadeLeft = false }: IdentityWallpaperProps) {
  const id = useId().replace(/:/g, "");
  const navy = tone === "navy";
  const field = navy ? "#0D2853" : "#FFFFFF";
  const ink = navy ? "#FFFFFF" : "#0D2853";
  const inkOpacity = navy ? 0.07 : 0.05;

  return (
    <svg
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 h-full w-full", className)}
      style={fadeLeft ? { maskImage: FADE_LEFT, WebkitMaskImage: FADE_LEFT } : undefined}
      preserveAspectRatio="xMidYMid slice"
      viewBox="0 0 1200 800"
    >
      <defs>
        {/* Identity motifs: fingerprint, ID card, password field, key. */}
        <pattern id={`p-${id}`} width="128" height="128" patternUnits="userSpaceOnUse">
          <g fill="none" stroke={ink} strokeOpacity={inkOpacity} strokeWidth="1.5" strokeLinecap="round">
            {/* fingerprint */}
            <path d="M21 34a11 11 0 0 1 20-6.4" />
            <path d="M24.5 35a7.5 7.5 0 0 1 14.3-3.2" />
            <path d="M28 36.5a4 4 0 0 1 7.6-1.7" />
            <path d="M43.2 32a11 11 0 0 1-3.6 11.5" />
            <path d="M23 41c2 2.6 4.6 4.3 7.6 5" />
            {/* ID card */}
            <rect x="78" y="20" width="32" height="21" rx="3.5" />
            <circle cx="87" cy="29" r="3.2" />
            <path d="M82 37.5c1-2.4 2.9-3.6 5-3.6s4 1.2 5 3.6" />
            <path d="M96 27h9M96 32h6" />
            {/* password field */}
            <rect x="14" y="86" width="40" height="14" rx="7" />
            {/* key */}
            <circle cx="86" cy="94" r="6" />
            <path d="M92 94h18M104 94v5M108 94v3.5" />
          </g>
          <g fill={ink} fillOpacity={inkOpacity}>
            <circle cx="23" cy="93" r="1.8" />
            <circle cx="30" cy="93" r="1.8" />
            <circle cx="37" cy="93" r="1.8" />
            <circle cx="44" cy="93" r="1.8" />
            <circle cx="64" cy="64" r="1.6" />
            <circle cx="120" cy="64" r="1.6" />
          </g>
        </pattern>
        <radialGradient id={`g1-${id}`} cx="85%" cy="10%" r="55%">
          <stop offset="0%" stopColor="#F58219" stopOpacity={navy ? 0.28 : 0.12} />
          <stop offset="100%" stopColor="#F58219" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`g2-${id}`} cx="5%" cy="95%" r="60%">
          <stop offset="0%" stopColor={navy ? "#2E5793" : "#BCCBE3"} stopOpacity={navy ? 0.55 : 0.4} />
          <stop offset="100%" stopColor={navy ? "#2E5793" : "#BCCBE3"} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="800" fill={field} />
      <rect width="1200" height="800" fill={`url(#g2-${id})`} />
      <rect width="1200" height="800" fill={`url(#g1-${id})`} />
      <rect width="1200" height="800" fill={`url(#p-${id})`} />
    </svg>
  );
}
