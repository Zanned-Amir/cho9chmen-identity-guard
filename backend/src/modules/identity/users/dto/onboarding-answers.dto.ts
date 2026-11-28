import { IsObject, IsOptional, ValidateBy } from 'class-validator';

/** Upper bound on the serialized answers blob, in characters. */
export const ONBOARDING_ANSWERS_MAX_LENGTH = 16_000;

/** Bounds a free-form object by its JSON size — it goes straight into a
 * jsonb column, so an unbounded blob would let a caller grow one row
 * without limit. */
export const MaxJsonLength = (max: number) =>
  ValidateBy({
    name: 'maxJsonLength',
    validator: {
      validate: (value: unknown) => {
        try {
          return JSON.stringify(value ?? null).length <= max;
        } catch {
          return false;
        }
      },
      defaultMessage: () => `answers must serialize to at most ${max} characters`,
    },
  });

/**
 * What a customer is allowed to send about their own onboarding: the
 * answers, and nothing else.
 *
 * Deliberately has no `status` and no timestamps. Those are transitions,
 * not data — the server decides when a flow was triggered, resolved or
 * edited, so a client cannot claim to have completed a flow it never ran,
 * back-date when it happened, or reopen a resolved one.
 *
 * `answers` is free-form so each app can shape its own onboarding
 * questions (e.g. `{ interests: ['a', 'b'], role: 'designer' }`).
 */
export class OnboardingAnswersDto {
  @IsOptional()
  @IsObject()
  @MaxJsonLength(ONBOARDING_ANSWERS_MAX_LENGTH)
  answers?: Record<string, unknown>;
}
