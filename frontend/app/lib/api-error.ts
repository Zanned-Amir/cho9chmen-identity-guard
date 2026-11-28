import axios from "axios";
import { toast } from "sonner";
import { API_ERROR_MESSAGES, validationMessage } from "./api-error-messages";

/** The parts of an error body this module knows how to read. */
interface ApiErrorBody {
  message?: unknown;
  code?: unknown;
  params?: unknown;
  /** Non-production only — `code` is also lifted to the top level. */
  details?: { code?: unknown; params?: unknown };
}

/**
 * The reason a request was refused, in French.
 *
 * A refused action (deleting a brand that still has products, moving a
 * category products are attached to) comes back with a stable `code` and
 * the `params` behind it. The backend stays English on purpose — see
 * `api-error-messages.ts` — so this is where the code becomes a sentence
 * the user can read.
 *
 * Resolution order:
 *   1. a French message built from `code` + `params`;
 *   2. the server's own `message`, for a code with no translation yet, or
 *      for text an admin authored themselves (a maintenance notice, the
 *      contact-form message) which arrives already written;
 *   3. undefined — the caller's own fallback wording stands.
 *
 * Undefined is also what network failures and stripped 500s produce, so
 * a caller can always rely on its fallback being used when there is
 * nothing better to say.
 */
export function apiErrorMessage(error: unknown): string | undefined {
  if (!axios.isAxiosError(error)) return undefined;

  const body = error.response?.data as ApiErrorBody | undefined;
  if (!body) return undefined;

  // `details` is the dev-only shape; the filter also lifts `code`/`params`
  // to the top level so this keeps working in production.
  const rawCode = body.code ?? body.details?.code;
  const code = typeof rawCode === "string" ? rawCode : undefined;
  const rawParams = body.params ?? body.details?.params;
  const params =
    rawParams && typeof rawParams === "object"
      ? (rawParams as Record<string, unknown>)
      : {};

  if (code) {
    const build = API_ERROR_MESSAGES[code];
    if (build) {
      try {
        const built = build(params).trim();
        if (built) return built;
      } catch {
        // A params shape that doesn't match what the builder expected must
        // not turn a handled refusal into an unhandled crash — fall through
        // to the server's own message instead.
      }
    }
  }

  const message = body.message;

  // class-validator returns an array of per-field messages; a service's
  // own exception returns a single string. Each line is translated on
  // its own, and an untranslated one is dropped rather than shown: a
  // raw "guest_checkout.Invalid phone number format" is worse than the
  // caller's own French fallback.
  const text = Array.isArray(message)
    ? message
        .filter((entry): entry is string => typeof entry === "string")
        .map(validationMessage)
        .filter((entry): entry is string => entry !== null)
        .join(" ")
    : typeof message === "string"
      ? message
      : undefined;

  const trimmed = text?.trim();
  if (!trimmed) return undefined;

  // Guard against the generic HTTP-status strings Nest emits when nothing
  // more specific was thrown ("Bad Request", "Forbidden resource") — those
  // are noise next to the caller's fallback, not an explanation.
  if (
    /^(bad request|forbidden|forbidden resource|unauthorized|internal server error|not found)$/i.test(
      trimmed,
    )
  ) {
    return undefined;
  }

  return trimmed;
}

/**
 * `toast.error` with the server's reason as the description when there is
 * one. `fallback` stays the headline either way, so the toast still reads
 * as "what you tried" first and "why not" second.
 */
export function toastApiError(error: unknown, fallback: string): void {
  const description = apiErrorMessage(error);
  toast.error(fallback, description ? { description } : undefined);
}
