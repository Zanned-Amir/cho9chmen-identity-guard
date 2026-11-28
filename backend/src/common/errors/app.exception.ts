import { HttpException, HttpStatus } from '@nestjs/common';
import { ERROR_MESSAGES, type ErrorCode } from './error-codes';

/**
 * Values a client needs to write its own sentence — the names of the
 * products blocking a delete, how many there are, the coupon in the way.
 *
 * Deliberately narrow: these are rendered into user-facing copy, so they
 * are labels and counts, never entities or anything that would leak more
 * than the page the user is already looking at shows.
 */
export type ErrorParams = Record<
  string,
  string | number | boolean | string[] | null
>;

/**
 * A refusal the client is expected to explain to a human.
 *
 * Carries an English message (the log line, and the fallback for a client
 * with no translation for this code), a stable {@link ErrorCode}, and the
 * values that make it specific. AllExceptionsFilter lifts `code` and
 * `params` to the top level of the response body — including in
 * production, where `details` is stripped — so they are always readable
 * by the client.
 *
 * Use this instead of a bare BadRequestException wherever the message is
 * meant to be *shown* to someone. A refusal only ever read by a developer
 * (a malformed id, a guard that should be unreachable) doesn't need a
 * code and shouldn't invent one.
 */
export class AppException extends HttpException {
  readonly code: ErrorCode;
  readonly params: ErrorParams;

  constructor(
    status: HttpStatus,
    code: ErrorCode,
    params: ErrorParams = {},
    /**
     * Overrides the registry's English text. Only for a message that
     * genuinely isn't constant — an admin-authored one, say. Leave unset
     * otherwise, so the code and its wording stay in one place.
     */
    messageOverride?: string,
  ) {
    super(
      {
        message: messageOverride ?? ERROR_MESSAGES[code],
        code,
        params,
      },
      status,
    );
    this.code = code;
    this.params = params;
  }

  static badRequest(
    code: ErrorCode,
    params: ErrorParams = {},
    messageOverride?: string,
  ): AppException {
    return new AppException(
      HttpStatus.BAD_REQUEST,
      code,
      params,
      messageOverride,
    );
  }

  static conflict(
    code: ErrorCode,
    params: ErrorParams = {},
    messageOverride?: string,
  ): AppException {
    return new AppException(HttpStatus.CONFLICT, code, params, messageOverride);
  }

  static forbidden(
    code: ErrorCode,
    params: ErrorParams = {},
    messageOverride?: string,
  ): AppException {
    return new AppException(
      HttpStatus.FORBIDDEN,
      code,
      params,
      messageOverride,
    );
  }

  static serviceUnavailable(
    code: ErrorCode,
    params: ErrorParams = {},
    messageOverride?: string,
  ): AppException {
    return new AppException(
      HttpStatus.SERVICE_UNAVAILABLE,
      code,
      params,
      messageOverride,
    );
  }
}
