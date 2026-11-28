import { AxiosError } from 'axios';

/**
 * Helpers shared by every service that talks to a third party over HTTP.
 *
 * One implementation, so two integrations don't end up logging failures in
 * two formats and filtering payloads by two rules.
 */

/**
 * Drops keys with no value.
 *
 * Third-party APIs are rarely indifferent to an empty field: an unset
 * filter sent as an empty string is read as a filter matching nothing,
 * and Meta rejects a payload carrying empty identity keys rather than
 * ignoring them. Omitting is not the same as sending nothing.
 */
export function definedFields<T extends Record<string, unknown>>(
  record: T,
): Record<string, NonNullable<T[keyof T]>> {
  return Object.fromEntries(
    Object.entries(record).filter(
      ([, value]) => value !== undefined && value !== null,
    ),
  ) as Record<string, NonNullable<T[keyof T]>>;
}

/**
 * A third party's failure in one line fit for a log.
 *
 * Status and body together, because either alone is usually useless: a
 * bare 422 does not say which field, and a body without a status does not
 * say whether it was refused or never arrived.
 *
 * Truncated on purpose. An error body can be an entire HTML page, and a
 * log line nobody can read is a log line nobody reads.
 */
export function describeHttpError(error: unknown, maxLength = 500): string {
  if (error instanceof AxiosError) {
    const status = error.response?.status ?? 'no status';
    const body = JSON.stringify(error.response?.data ?? error.message);
    return `${status} ${body.slice(0, maxLength)}`;
  }

  return error instanceof Error ? error.message : String(error);
}
