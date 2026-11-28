// components/common/AppImage.tsx
import { useEffect, useRef, useState } from "react";
import { Image } from "@unpic/react";
import Skeleton, { SkeletonTheme } from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";
import { DefaultImage } from "@/assets/svg";
import notFoundImage from "@/assets/images/not-found.jpg?url";
import { cn } from "@/lib/utils";

interface AppImageProps {
  src?: string;
  alt?: string;
  width?: number;
  height?: number;
  className?: string;
  wrapperClassName?: string;
  fallbackClassName?: string;
  fallbackSrc?: string;
  layout?: "constrained" | "fixed";
  priority?: boolean;
  /** True while the caller's own lookup of `src` (a product's main image, a
   * category's photo…) is still in flight. Shows a skeleton instead of
   * rendering as if `src` were simply absent — without this, "no src yet"
   * and "this genuinely has no image" looked identical, so every card
   * flashed the not-found picture for however long its own image query
   * took: worse on a slow connection, or on the very first request for a
   * lazily-generated thumbnail (see backend FilesService.ensureThumbnail).
   */
  isLoading?: boolean;
  /**
   * A different *file* to load on small screens — art direction, not
   * resizing.
   *
   * For a category, `src` is the 1600 x 480 banner and this is the
   * 400 x 400 square: the banner is 3.33:1, so in a phone-width hero it
   * renders about 110px tall and shows a middle sliver of the photo.
   * Scaling cannot fix that; only a differently-composed image can.
   *
   * Implemented as <picture><source media> rather than swapping `src`
   * from a matchMedia hook, because the browser then picks before it
   * loads anything — a JS swap downloads the wrong image first and
   * visibly changes it after hydration.
   */
  mobileSrc?: string;
  /** Breakpoint for `mobileSrc`. Defaults to Tailwind's `md`, which is
   * where the storefront's own layouts switch. */
  mobileMedia?: string;
}

// One retry, after a short pause, before treating a failed load as final —
// a transient blip (or a thumbnail request landing mid-generation) isn't
// "this image doesn't exist", and shouldn't read as one on the first
// failed attempt.
const RETRY_DELAY_MS = 600;

function withCacheBust(url: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}_retry=${Date.now()}`;
}

export function AppImage({
  src,
  alt = "",
  width = 56,
  height = 56,
  className,
  wrapperClassName,
  fallbackClassName,
  fallbackSrc = notFoundImage,
  layout = "constrained",
  priority = false,
  isLoading = false,
  mobileSrc,
  mobileMedia = "(max-width: 767px)",
}: AppImageProps) {
  const isValidSrc = typeof src === "string" && src.trim() !== "";
  const [currentSrc, setCurrentSrc] = useState(isValidSrc ? src : fallbackSrc);
  const [showSvgFallback, setShowSvgFallback] = useState(false);
  const [retrying, setRetrying] = useState(false);
  // Dropped once anything fails: with a <source> still matching, the
  // browser keeps choosing it and the retry/fallback chain below can
  // never actually take effect.
  const [useMobileSource, setUseMobileSource] = useState(true);
  const hasRetried = useRef(false);

  useEffect(() => {
    setCurrentSrc(isValidSrc ? src : fallbackSrc);
    setShowSvgFallback(false);
    setRetrying(false);
    setUseMobileSource(true);
    hasRetried.current = false;
  }, [src, isValidSrc, fallbackSrc, mobileSrc]);

  if (isLoading || retrying) {
    return (
      <SkeletonTheme baseColor="#eeedea" highlightColor="#f7f6f4">
        <Skeleton
          className={cn("block! h-full w-full", wrapperClassName || className)}
          borderRadius={12}
        />
      </SkeletonTheme>
    );
  }

  if (showSvgFallback) {
    return (
      <div
        className={cn(
          "flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-background-subtle",
          wrapperClassName || className,
        )}
        style={{ width, height }}
        role="img"
        aria-label={alt}
      >
        <DefaultImage
          className={cn("h-6 w-6 text-foreground-muted", fallbackClassName)}
        />
      </div>
    );
  }

  const image = (
    <Image
      src={currentSrc as string}
      alt={alt}
      width={width}
      height={height}
      layout={layout}
      // Only when true: unpic forwards a `priority={false}` straight onto
      // the <img>, and React warns about a non-boolean attribute on every page.
      {...(priority && { priority: true })}
      // Explicit, because unpic leaves it off for a host it doesn't know
      // (our S3). A non-lazy <img> makes React 19 add a <link rel=preload>
      // at the top of <head> for it — two dozen on the home page pushed the
      // title and og: tags 12 KB down, and link previews (WhatsApp) came
      // out empty.
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      className={cn(
        "shrink-0 overflow-hidden rounded-xl bg-background-subtle object-cover",
        className,
      )}
      onError={() => {
        setUseMobileSource(false);
        if (currentSrc !== fallbackSrc && !hasRetried.current) {
          hasRetried.current = true;
          const original = currentSrc as string;
          setRetrying(true);
          window.setTimeout(() => {
            setRetrying(false);
            setCurrentSrc(withCacheBust(original));
          }, RETRY_DELAY_MS);
          return;
        }
        if (currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        } else {
          setShowSvgFallback(true);
        }
      }}
    />
  );

  const showMobileSource =
    useMobileSource &&
    typeof mobileSrc === "string" &&
    mobileSrc.trim() !== "" &&
    currentSrc !== fallbackSrc;

  if (!showMobileSource) return image;

  return (
    <picture>
      <source media={mobileMedia} srcSet={mobileSrc} />
      {image}
    </picture>
  );
}
