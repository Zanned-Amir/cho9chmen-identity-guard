import { cn } from "@/lib/utils";

export interface CarouselDotsProps {
  count: number;
  activeIndex: number;
  onDotClick?: (index: number) => void;
  className?: string;
}

export function CarouselDots({
  count,
  activeIndex,
  onDotClick,
  className,
}: CarouselDotsProps) {
  return (
    <div
      className={cn("inline-flex items-center gap-2", className)}
      role="tablist"
      aria-label="Carousel pagination"
    >
      {Array.from({ length: count }, (_, index) => {
        const isActive = index === activeIndex;

        return (
          <button
            key={index}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={`Go to slide ${index + 1}`}
            onClick={() => onDotClick?.(index)}
            className={cn(
              "h-2 rounded-full transition-all",
              isActive ? "w-6 bg-primary" : "w-2 bg-border-strong",
            )}
          />
        );
      })}
    </div>
  );
}
