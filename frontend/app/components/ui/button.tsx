import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full text-button transition-[color,background-color,box-shadow,transform] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // The tinted drop shadows are part of the button in Figma, not an
        // elevation added later — each one is the button's own colour, so
        // a navy button sits on navy shade and an orange one on orange.
        // Dropped while disabled, where a lift would suggest it's live.
        primary:
          "bg-primary !text-white shadow-[0_2px_4px_rgba(13,40,83,0.22)] hover:bg-primary-hover disabled:bg-neutral-300 disabled:shadow-none disabled:!text-foreground-muted",
        accent:
          "bg-accent !text-white shadow-[0_3px_5px_rgba(245,130,25,0.3)] hover:bg-accent-hover disabled:bg-neutral-300 disabled:shadow-none disabled:!text-foreground-muted",
        secondary:
          "border border-border-strong bg-white !text-primary hover:bg-background-subtle disabled:border-transparent disabled:bg-neutral-300 disabled:!text-foreground-muted",
        ghost:
          "bg-transparent !text-primary hover:bg-background-subtle disabled:!text-foreground-muted",

        danger:
          "bg-error !text-white hover:bg-red-700 disabled:bg-neutral-300 disabled:!text-foreground-muted",
      },
      // Only padding changes by size — typography always stays `text-button`
      // (already in the base classes above, applied unconditionally) per
      // Design tokens (app/app.css): there is no separate "small button" type scale.
      // `sm` used to also add `text-body-sm` here, stacking a second,
      // conflicting text-size/weight/family utility on the same element.
      // Tailwind-merge doesn't know these two custom design-token classes
      // conflict (it only dedupes its own built-in scale, not arbitrary
      // custom utility names), so both stayed in the class list and the
      // one that happened to be declared later in that page's compiled
      // CSS silently won — which is exactly why two `size="sm"` buttons on
      // different pages (e.g. Produits vs Inventaire) could render with a
      // different font despite identical props.
      size: {
        default: "px-6 py-[13px]",
        sm: "px-4 py-2",
        lg: "px-8 py-4",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends
    ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";

    return (
      <Comp
        ref={ref}
        type={!asChild ? (type ?? "button") : undefined}
        className={cn(buttonVariants({ variant, size }), className)}
        data-slot="button"
        data-size={size ?? "default"}
        {...props}
      />
    );
  },
);

Button.displayName = "Button";

export { Button, buttonVariants };
