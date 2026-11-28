import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const avatarVariants = cva(
  "inline-flex items-center justify-center overflow-hidden rounded-full border border-border bg-background-subtle text-center font-heading font-semibold text-primary",
  {
    variants: {
      size: {
        sm: "size-8 text-sm",
        md: "size-10 text-sm",
        lg: "size-12 text-base",
      },
    },
    defaultVariants: {
      size: "md",
    },
  },
);

export interface AvatarProps extends VariantProps<typeof avatarVariants> {
  src?: string;
  alt?: string;
  name?: string;
  className?: string;
}

export function Avatar({ src, alt, name, size, className }: AvatarProps) {
  const initials =
    name
      ?.split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") ?? "AC";

  if (src) {
    return (
      <img
        src={src}
        alt={alt ?? name ?? "Avatar"}
        className={cn(avatarVariants({ size }), className)}
      />
    );
  }

  return (
    <span className={cn(avatarVariants({ size }), className)}>{initials}</span>
  );
}
