import { forwardRef, type AnchorHTMLAttributes } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const textLinkVariants = cva(
  "inline-flex items-center text-body-sm transition-colors cursor-pointer",
  {
    variants: {
      underline: {
        none: "",
        hover: "hover:underline",
        always: "underline",
      },
      /** "default" is foreground text that only picks up accent on hover
       * (nav-ish links: "Voir tout", "Tout effacer"…). "accent" is
       * always orange — Figma's own "Découvrir →" card links (e.g. node
       * 1069:15194's category cards) render in text/accent at rest, not
       * just on hover. */
      tone: {
        default: "text-foreground hover:text-accent",
        accent: "text-accent-text hover:text-orange-700",
      },
    },
    defaultVariants: {
      underline: "none",
      tone: "default",
    },
  },
);

export interface TextLinkProps
  extends
    AnchorHTMLAttributes<HTMLAnchorElement>,
    VariantProps<typeof textLinkVariants> {
  asChild?: boolean;
}

const TextLink = forwardRef<HTMLAnchorElement, TextLinkProps>(
  ({ className, underline, tone, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "a";

    return (
      <Comp
        ref={ref}
        className={cn(textLinkVariants({ underline, tone, className }))}
        {...props}
      />
    );
  },
);

TextLink.displayName = "TextLink";

export { TextLink, textLinkVariants };
