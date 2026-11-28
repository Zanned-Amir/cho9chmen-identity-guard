import { applyDecorators } from '@nestjs/common';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsEmail, type ValidationOptions } from 'class-validator';

/**
 * Drop-in replacement for @IsEmail() that also normalizes the value
 * before validation ever sees it: trimmed and lowercased.
 *
 * Email addresses were being stored and compared exactly as typed —
 * @IsEmail() only checks the format is valid, it does not touch casing —
 * so "User@Example.com" and "user@example.com" landed as two different
 * strings everywhere an email is the lookup key: login, the unique
 * constraint on users.email, invites, password reset. A customer typing
 * their own address back in a different case than they originally used
 * got "account not found" instead of a match, and nothing stopped the
 * same address from quietly registering twice under different casing.
 * The local part of an address is technically case-sensitive per RFC
 * 5321, but essentially no real mail provider treats it that way, and
 * consistency here is what every other app does.
 *
 * Relies on the global ValidationPipe's `transform: true` (see main.ts)
 * — that is what makes @Transform actually mutate the incoming DTO
 * before a controller/service ever reads it, not just during validation.
 */
export function NormalizedEmail(validationOptions?: ValidationOptions) {
  return applyDecorators(
    Transform(({ value }: TransformFnParams) =>
      typeof value === 'string' ? value.trim().toLowerCase() : value,
    ),
    IsEmail({}, validationOptions),
  );
}
