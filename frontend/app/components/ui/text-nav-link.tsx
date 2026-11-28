import { forwardRef } from "react";
import { NavLink, type NavLinkProps } from "react-router";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const textLinkVariants = cva(
  "inline-flex items-center text-body-sm text-foreground transition-colors hover:text-accent",
  {
    variants: {
      underline: {
        none: "",
        hover: "hover:underline",
        always: "underline",
      },
      active: {
        false: "",
        true: "text-accent",
      },
    },
    defaultVariants: {
      underline: "none",
      active: false,
    },
  },
);

type TextNavLinkProps = NavLinkProps & VariantProps<typeof textLinkVariants>;

const TextNavLink = forwardRef<HTMLAnchorElement, TextNavLinkProps>(
  ({ className, underline, ...props }, ref) => {
    return (
      <NavLink
        ref={ref}
        {...props}
        className={({ isActive, isPending }) =>
          cn(
            textLinkVariants({
              underline,
              active: isActive,
            }),
            isPending && "opacity-70",
            className,
          )
        }
      />
    );
  },
);

TextNavLink.displayName = "TextNavLink";

export { TextNavLink };
