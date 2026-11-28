import Decimal from "decimal.js";

/**
 * Decimal-safe money helpers — mirrors the backend's pattern
 * (`ProductsService.normalizeDecimal` / `Product.computeFields`, both in
 * `backend/src/modules/catalog/products/...`, both built on decimal.js).
 *
 * Plain `Number` arithmetic (`sellingPrice * (1 + tax / 100)`, then
 * `Math.round(x * 1000) / 1000`) is IEEE-754 floating point — it drifts on
 * perfectly ordinary inputs (e.g. `1.005 * 100 === 100.49999999999999`) and
 * `Math.round` rounds to nearest, while Postgres' `TRUNC(...)` (the actual
 * source of truth for `price_with_tax`) truncates toward zero. Using plain
 * numbers for a *live preview* can silently disagree with the value the
 * backend will actually persist. Route all product money math through
 * these helpers instead of inline `*`/`Math.round`.
 */

const MONEY_PLACES = 3;

/** Truncates (rounds toward zero) to `places` decimals — matches Postgres'
 * `TRUNC(...)` used for `price_with_tax`'s generated column and the
 * backend's `truncMoney`/`normalizeDecimal(..., Decimal.ROUND_DOWN)`. */
export function toMoney(value: Decimal.Value, places = MONEY_PLACES): number {
  return new Decimal(value).toDecimalPlaces(places, Decimal.ROUND_DOWN).toNumber();
}

/** `TRUNC(sellingPrice * (1 + taxPercentage / 100), 3)` — exactly the SQL
 * expression backing `Product.price_with_tax` / `ProductVersion.price_with_tax`,
 * so a form's live preview matches what the backend will actually store. */
export function computePriceWithTax(sellingPrice: Decimal.Value, taxPercentage: Decimal.Value): number {
  const tax = new Decimal(taxPercentage || 0).div(100);
  return toMoney(new Decimal(sellingPrice || 0).mul(tax.plus(1)));
}

/** Decimal-safe difference between two money figures, truncated to money
 * precision. Raw `a - b` on floats lands a hair off on perfectly ordinary
 * values (`2.481 - 2.085 === 0.3960000000000001`, `2.48 - 2.085 ===
 * 0.39499999999999996`) and toMoney *truncates* rather than rounds, so that
 * hair becomes a whole missing millime — which is exactly how a TVA line
 * came out one millime short of its own "Prix TTC − Prix HT". */
export function subtractMoney(a: Decimal.Value, b: Decimal.Value): number {
  return toMoney(new Decimal(a || 0).minus(b || 0));
}

/** Gross profit (selling price − cost price), truncated to money precision. */
export function computeProfit(sellingPrice: Decimal.Value, costPrice: Decimal.Value): number {
  return toMoney(new Decimal(sellingPrice || 0).minus(costPrice || 0));
}

/** Profit as a % of selling price — display-only (not persisted anywhere),
 * so ROUND_HALF_UP (nearest) is fine here, unlike the money fields above. */
export function computeMarginPercent(sellingPrice: Decimal.Value, costPrice: Decimal.Value): number {
  const sell = new Decimal(sellingPrice || 0);
  if (sell.lte(0)) return 0;
  const profit = sell.minus(costPrice || 0);
  return profit.div(sell).mul(100).toDecimalPlaces(1, Decimal.ROUND_HALF_UP).toNumber();
}

export type DiscountKind = "percentage" | "fixed";

/** The tax portion of a price, at money precision.
 *
 * Derived from the rate rather than from "price incl. tax minus price
 * excl. tax": the excl.-tax figure carries six decimals, so the
 * subtraction dumped whatever those decimals held into the VAT line, and
 * a breakdown labelled "TVA (19 %)" showed a figure that was not 19% of
 * the price beside it. */
export function computeTaxAmount(
  priceExclTax: Decimal.Value,
  taxPercentage: Decimal.Value,
): number {
  return toMoney(
    new Decimal(priceExclTax || 0).mul(new Decimal(taxPercentage || 0).div(100)),
  );
}

/** `Product.computeFields`'s own discount step: `selling_price` minus a %
 * or a flat amount — the excl.-tax price a discount actually produces,
 * before tax is even considered.
 *
 * Kept at `selling_price`'s own six places, exactly as the entity does.
 * Cutting it to three first lost up to a millime before tax was added,
 * and a three-decimal figure times (1 + tax) cannot land on every
 * millime, so about one target price in six was unreachable. */
export function computePriceAfterDiscount(
  sellingPrice: Decimal.Value,
  discountType: DiscountKind,
  discountValue: Decimal.Value,
): number {
  const sell = new Decimal(sellingPrice || 0);
  const value = new Decimal(discountValue || 0);
  const discounted =
    discountType === "percentage"
      ? sell.mul(new Decimal(1).minus(value.div(100)))
      : sell.minus(value);
  return Decimal.max(discounted, 0)
    .toDecimalPlaces(6, Decimal.ROUND_DOWN)
    .toNumber();
}

/** `price_with_tax_after_discount` — the discount first, then tax, money
 * precision applied only at the end, exactly like `Product.computeFields`.
 * Kept as one named function so every call site goes through the same
 * shape as the server. */
export function computePriceWithTaxAfterDiscount(
  sellingPrice: Decimal.Value,
  taxPercentage: Decimal.Value,
  discountType: DiscountKind,
  discountValue: Decimal.Value,
): number {
  return computePriceWithTax(
    computePriceAfterDiscount(sellingPrice, discountType, discountValue),
    taxPercentage,
  );
}

/**
 * A typed number, cut to `places` digits after the separator.
 *
 * `step` alone does not do this: the browser lets a fourth decimal be
 * typed and only complains on submit, which is how an admin ends up
 * staring at a field they cannot save and no explanation of why. Dropping
 * the extra digit as it is typed says it immediately, and it is the one
 * rule these fields have — the millime is the smallest thing this shop
 * charges.
 *
 * Cuts rather than rounds: the digits shown are the digits meant, and a
 * field that changes what was already typed is worse than one that
 * ignores what comes after.
 */
export function limitTypedDecimals(raw: string, places: number): string {
  // An `input[type=number]` hands over "" for anything it cannot parse
  // yet — a lone "-", a trailing separator mid-typing. Nothing to cut,
  // and nothing that should be rewritten underneath the cursor.
  const dot = raw.indexOf(".");
  if (dot < 0) return raw;
  return raw.length - dot - 1 > places ? raw.slice(0, dot + places + 1) : raw;
}

/**
 * The same limit, applied to a react-hook-form field.
 *
 * `register` returns an uncontrolled input, so cutting the value in
 * `setValueAs` would fix what the form holds and leave the extra digit
 * sitting on screen. This rewrites the input itself before handing the
 * event on, so the two never disagree.
 */
export function limitFieldDecimals<
  T extends { onChange: (event: { target: { value: string } }) => unknown },
>(field: T, places: number): T {
  return {
    ...field,
    onChange: (event: { target: { value: string } }) => {
      event.target.value = limitTypedDecimals(event.target.value, places);
      return field.onChange(event);
    },
  };
}

/**
 * A stored decimal, written the shortest way that means the same number.
 *
 * Money columns come back at their full scale — `selling_price` is
 * `numeric(12,6)`, so a cost of 2,500 arrives as "2.500000" and a
 * discount of none as "0.0000". Putting that straight into a number
 * field shows the column's scale to whoever is filling the form, which
 * is nobody's business but the database's. Dropping trailing zeros
 * changes no value, so a price that really needs its decimals keeps
 * every one of them.
 */
export function trimStoredDecimal(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const parsed = new Decimal(value);
  return parsed.isFinite() ? parsed.toString() : String(value);
}

/**
 * The most decimals a discount may be written with.
 *
 * A ceiling, never a target. The search below starts at whole percent
 * and stops at the first scale that lands on the price asked for, so a
 * half-price product keeps a discount of 50 and most of the rest come
 * out at two or three places. The fourth is only reached when three
 * would be wrong.
 *
 * Three alone is not enough, and an amount is why. It comes off the
 * excl.-tax price, so one millime of discount moves the customer's price
 * by 1,19 — coarser than the millime that price is rounded to, which
 * leaves about one target in six unreachable however the search is
 * written. Measured on this shop's catalogue: 137 of 800 missed at three
 * places, none at four. A percentage's step scales with the price and so
 * misses only 4 of 800, all on the two products over 100 DT excl. tax —
 * but 4 is still 4, and a fourth decimal on those is better than a price
 * that will not sit still.
 */
export const MAX_DISCOUNT_PLACES = 4;

/** The discount value (in `discountType`'s own unit) that gets a product
 * as close as possible to `targetPriceWithTax` once tax is added back —
 * the reverse of computePriceWithTaxAfterDiscount, for a "prix promo
 * souhaité" helper.
 *
 * Rounds in the direction that favours the target the same way
 * PriceBeforeDiscountField does: the excl.-tax price a discount must reach is
 * rounded *up*, to 6 places (matching `selling_price`'s own DB scale, same
 * reasoning as that field — see its own comment for why 3 places wasn't
 * enough precision to land the truncated total back on the target), and
 * the discount value itself is then rounded *down* (a smaller discount
 * raises the resulting price, same safe direction) — a discount computed
 * here never makes the final price cheaper than asked for.
 */
export function computeDiscountValueForTarget(
  sellingPrice: Decimal.Value,
  taxPercentage: Decimal.Value,
  discountType: DiscountKind,
  targetPriceWithTax: Decimal.Value,
): number {
  const sell = new Decimal(sellingPrice || 0);
  const tax = new Decimal(taxPercentage || 0).div(100);
  const target = new Decimal(targetPriceWithTax || 0);
  if (sell.lte(0) || target.lte(0)) return 0;

  const neededExclTax = target.div(tax.plus(1)).toDecimalPlaces(6, Decimal.ROUND_UP);
  // The target is at or above the undiscounted price — no discount gets
  // there, so there is nothing to apply.
  if (neededExclTax.gte(sell)) return 0;

  const asValue = (exclTax: Decimal) =>
    discountType === "percentage"
      ? sell.minus(exclTax).div(sell).mul(100)
      : sell.minus(exclTax);

  // The price this value really produces, computed the way the product
  // itself does. Arithmetic alone is not enough: the final price is
  // truncated to the millime, so the value that looks right can still
  // land a millime below what was asked.
  const priceFor = (value: Decimal) =>
    new Decimal(
      computePriceWithTaxAfterDiscount(sell, taxPercentage, discountType, value),
    );

  // The fewest decimals that still land on the price asked for.
  //
  // A discount an admin reads as "50 %" should say 50, not 50,0048. The
  // extra places exist because a discount is what gets stored and the
  // price is derived from it, so some prices are only reachable at four
  // — but that is the exception, and writing every discount at four
  // places put the plumbing on screen (and had the browser reject the
  // form's own answer for stepping too finely). So try whole percent
  // first and stop at the first scale that hits the target exactly.
  let closest = new Decimal(0);

  for (let places = 0; places <= MAX_DISCOUNT_PLACES; places += 1) {
    const step = new Decimal(10).pow(-places);

    let value = asValue(neededExclTax).toDecimalPlaces(places, Decimal.ROUND_UP);
    if (value.lt(0)) value = new Decimal(0);

    // Walk to the value that lands on the target exactly: more discount
    // while the price is still above it, then back off while it is below.
    // A few steps at most, and bounded so a pathological case cannot spin.
    for (let i = 0; i < 64 && priceFor(value).gt(target); i += 1) {
      value = value.plus(step);
    }
    for (let i = 0; i < 64 && priceFor(value).lt(target); i += 1) {
      if (value.lte(0)) break;
      value = value.minus(step);
    }

    closest = Decimal.max(value, 0);
    if (priceFor(closest).eq(target)) return closest.toNumber();
  }

  return closest.toNumber();
}
