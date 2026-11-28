import { cva, type VariantProps } from "class-variance-authority";

/**
 * `flex-wrap` on the row, `whitespace-nowrap` on each part.
 *
 * The amount arrives already formatted — "1 299,500 DT" — and the space
 * before the currency is an ordinary one, so a card too narrow for the
 * whole string broke it there and dropped "DT" onto its own line under
 * the number. Three-digit prices with a discount beside them hit it
 * routinely on the desktop grid.
 *
 * Keeping the parts unbreakable and letting the row wrap between them
 * means the line breaks where it reads correctly — the struck-through old
 * price or the −X% chip moves down as a unit — and a price is never split
 * from its currency.
 */
const priceVariants = cva(
  // tabular-nums is not cosmetic here. Proportional digits are different
  // widths, so a quantity going 1 → 2, or 9 → 10, changed how wide the
  // total was and shifted everything aligned against it. In a cart, where
  // the customer is pressing "+" and watching that number, the figures
  // appeared to jump sideways on every press.
  "inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-heading tabular-nums",
  {
    variants: {
      size: {
        sm: "text-body-sm",
        md: "text-price",
        lg: "text-title",
      },
    },
    defaultVariants: {
      size: "md",
    },
  },
);

/** Largest first: shrinking means stepping one place down this list. */
const SIZE_STEPS = ["lg", "md", "sm"] as const;

type PriceSize = (typeof SIZE_STEPS)[number];

/**
 * Where a formatted amount stops fitting the space these cards give it.
 *
 * Counted on the formatted string, not the number, because that is what
 * actually has to fit: "1 234,000 DT" is twelve characters whatever it is
 * worth, and the thousands separators are what make a large total wide.
 */
const SHRINK_ABOVE = 13;

/**
 * One size smaller for an amount too long to sit on its line.
 *
 * Shrinking beats the alternatives. Wrapping splits a price across two
 * lines; letting it overflow pushes the quantity stepper or the remove
 * button out of reach on a narrow screen. A slightly smaller total is
 * still read at a glance, and the row keeps its shape whatever the
 * customer adds.
 */
function fitSize(amount: string, size: PriceSize): PriceSize {
  if (amount.length <= SHRINK_ABOVE) return size;
  return SIZE_STEPS[Math.min(SIZE_STEPS.indexOf(size) + 1, SIZE_STEPS.length - 1)];
}

interface PriceProps extends VariantProps<typeof priceVariants> {
  amount: string;
  oldAmount?: string;
  discount?: string;
  showOldPrice?: boolean;
  /** Set false where the container is wide enough that a long amount can
   * simply be long — a table cell, an invoice line. */
  autoFit?: boolean;
  className?: string;
}

export function Price({
  amount,
  oldAmount,
  discount,
  showOldPrice = false,
  size = "md",
  autoFit = true,
  className,
}: PriceProps) {
  const resolved = autoFit ? fitSize(amount, size as PriceSize) : size;

  return (
    <div className={priceVariants({ size: resolved, className })}>
      <span className="font-bold whitespace-nowrap text-foreground">{amount}</span>
      {showOldPrice && oldAmount && (
        <span className="whitespace-nowrap text-body-sm text-foreground-muted line-through">
          {oldAmount}
        </span>
      )}
      {showOldPrice && discount && (
        <span className="whitespace-nowrap text-caption font-semibold text-accent-text">
          {discount}
        </span>
      )}
    </div>
  );
}
