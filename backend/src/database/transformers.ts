import Decimal from 'decimal.js';
import { DecimalHelper } from 'src/common/utils/decimal.helper';
import { ValueTransformer } from 'typeorm';

export const int_transformer: ValueTransformer = {
  to: (value: number | null) => value,
  from: (value: string | null) => (value !== null ? Number(value) : null),
};

export const bigint_transformer: ValueTransformer = {
  to: (value: number | null) => value,
  from: (value: string | null) => (value !== null ? Number(value) : null),
};

/**
 * A decimal column's transformer, at that column's own scale.
 *
 * The scale has to be the column's, not a shared default. This ran at
 * three places for every decimal in the app, including `selling_price`,
 * which is `numeric(12,6)` — so the last thing to touch a price before it
 * reached Postgres rounded away the three decimals that let a
 * tax-inclusive total land on the figure an admin typed. Asking for 2,480
 * stored 2.084 and sold at 2,479. Nothing upstream could prevent it:
 * whatever precision the service computed, this threw it away on the way
 * past.
 *
 * It applies on the way out as well as in, so a six-decimal price read
 * back through a three-place transformer would be just as wrong.
 */
export function decimalTransformer(scale: number): ValueTransformer {
  return {
    // `undefined` (the column was simply left unset on a `.create()`/`.save()`
    // call) must stay `undefined`, NOT become `null` — TypeORM omits an
    // `undefined` column from the generated INSERT entirely, letting the
    // DB's own `DEFAULT` apply. Coercing it to `null` here used to force an
    // explicit `NULL` into the INSERT instead, which crashed on any NOT NULL
    // decimal column that has a DB default and was intentionally left unset
    // (e.g. OrderItem.refunded_amount). An explicit `null` (a real "no
    // value" on a nullable column) is still passed through as `null`.
    to: (value?: Decimal.Value | null) => {
      if (value === undefined) return undefined;
      if (value === null) return null;
      return DecimalHelper.toDbString(value, scale);
    },
    from: (value?: string | null) => {
      if (value === null || value === undefined) return null;
      return DecimalHelper.toDbString(value, scale);
    },
  };
}

/** Three places — the millime, and the scale of most money columns here.
 * A column with a different scale passes its own to decimalTransformer. */
export const decimal_transformer: ValueTransformer = decimalTransformer(3);
