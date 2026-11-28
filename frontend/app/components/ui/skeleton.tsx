import { cva, type VariantProps } from "class-variance-authority";

const skeletonVariants = cva("bg-background-subtle animate-pulse", {
  variants: {
    shape: {
      line: "h-3 w-full rounded",
      block: "h-20 w-full rounded-lg",
      circle: "w-10 h-10 rounded-full",
    },
  },
  defaultVariants: {
    shape: "line",
  },
});

interface SkeletonProps extends VariantProps<typeof skeletonVariants> {
  className?: string;
}

export function Skeleton({ shape, className }: SkeletonProps) {
  return <div className={skeletonVariants({ shape, className })} />;
}
