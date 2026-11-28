/**
 * Typed helpers for building nestjs-paginate `filter.<column>` query
 * values (https://github.com/ppetzold/nestjs-paginate — `FilterOperator`).
 * A bare value is treated as `$eq` implicitly, so `eq` intentionally
 * doesn't prefix; every other operator does. Use these instead of hand
 * -typing `$gte:...`/`$in:...` strings at call sites — team-role/api.ts's
 * `toQueryParams` sends whatever string these produce straight through as
 * `filter.<key>=<value>`.
 */
export type NestPaginateOperator =
  | "eq"
  | "ne"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "btw"
  | "in"
  | "contains"
  | "ilike"
  | "sw"
  | "not";

export function buildFilterValue(
  operator: NestPaginateOperator,
  value: string | number | Array<string | number>,
): string {
  const raw = Array.isArray(value) ? value.join(",") : String(value);
  return operator === "eq" ? raw : `$${operator}:${raw}`;
}

export const filterEq = (value: string | number) => buildFilterValue("eq", value);
export const filterNe = (value: string | number) => buildFilterValue("ne", value);
export const filterGt = (value: string | number) => buildFilterValue("gt", value);
export const filterGte = (value: string | number) => buildFilterValue("gte", value);
export const filterLt = (value: string | number) => buildFilterValue("lt", value);
export const filterLte = (value: string | number) => buildFilterValue("lte", value);
export const filterIn = (values: Array<string | number>) => buildFilterValue("in", values);
export const filterContains = (value: string) => buildFilterValue("contains", value);
export const filterIlike = (value: string) => buildFilterValue("ilike", value);

/** Inclusive range — nestjs-paginate's `$btw` expects exactly two values. */
export const filterBetween = (from: string | number, to: string | number) =>
  buildFilterValue("btw", [from, to]);

/** nestjs-paginate's `$null` operator takes no value of its own (unlike
 * every operator above) — matches rows where the column IS NULL. */
export const FILTER_NULL = "$null";
