import type { ConfigService } from '@nestjs/config';

/**
 * Reads a boolean environment variable safely.
 *
 * `config.get<boolean>('X')` is a lie the type system happily accepts:
 * environment variables are always strings, so a var set to `false`
 * can come back as the *string* `"false"` — which is truthy. Anything
 * written as `if (config.get<boolean>('FEATURE'))` then behaves as if the
 * feature were on precisely when it was switched off.
 *
 * Nest's ConfigService usually shields you from this, because a
 * `Joi.boolean()` in the validation schema coerces the value and the
 * validated object is consulted before `process.env`. "Usually" is the
 * problem: a key missing from the schema, read before validation, or
 * reached through a different code path falls through to the raw string
 * and silently flips meaning.
 *
 * This normalises both shapes, and treats an unset value as the caller's
 * fallback rather than as `false`.
 *
 * `getOrThrow` rather than `get`: every key this is called with declares
 * a default in the Joi schema, so a miss here means the key was never
 * added to that schema — a wiring mistake worth failing the boot over,
 * not something to paper over with a fallback.
 */
export function readBooleanEnv(
  config: ConfigService,
  key: string,
  fallback: boolean,
): boolean {
  const value = config.getOrThrow(key);

  if (value === null || value === '') return fallback;
  if (typeof value === 'boolean') return value;

  const normalized = String(value).trim().toLowerCase();

  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;

  // Something unparseable — honour the fallback rather than guessing, and
  // let the caller's default decide the safe direction.
  return fallback;
}

/**
 * Reads a setting that is on, off, or "decide for me".
 *
 * Some switches genuinely have three states: DATABASE_SSL is on for a
 * managed provider, off for a container on the same host, and 'auto' for
 * "whatever NODE_ENV implies". Spelling the third one out beats leaving
 * the variable unset and hiding the rule in code — `auto` shows up in
 * `.env` where someone reading it can see a decision was made.
 */
export function readTriStateEnv(
  config: ConfigService,
  key: string,
  autoValue: boolean,
): boolean {
  const value = String(config.getOrThrow(key)).trim().toLowerCase();
  if (value === 'auto' || value === '') return autoValue;
  return readBooleanEnv(config, key, autoValue);
}
