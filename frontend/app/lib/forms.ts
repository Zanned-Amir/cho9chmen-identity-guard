import type { FieldNamesMarkedBoolean, FieldValues } from "react-hook-form";

/**
 * Extracts only the fields react-hook-form has marked dirty, so a PATCH
 * mutation sends just what actually changed instead of resubmitting the
 * whole form every time (matters for our settings pages: they're all
 * single-row config objects other admins/tabs may be editing concurrently,
 * so resending untouched fields risks clobbering a change nobody meant to
 * touch here).
 *
 * Flat objects only — fine for every settings form in this app, none of
 * them nest fields.
 */
export function getDirtyValues<T extends FieldValues>(
  dirtyFields: Partial<Readonly<FieldNamesMarkedBoolean<T>>>,
  values: T,
): Partial<T> {
  const result: Partial<T> = {};

  for (const key of Object.keys(dirtyFields) as (keyof T)[]) {
    if ((dirtyFields as Partial<Record<keyof T, unknown>>)[key]) {
      result[key] = values[key];
    }
  }

  return result;
}
