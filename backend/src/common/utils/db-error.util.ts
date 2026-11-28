import {
  UNIQUE_CONSTRAINT_MESSAGES,
  FK_CONSTRAINT_MESSAGES,
  CHECK_CONSTRAINT_MESSAGES,
} from '../constant/database.constant';

// ─── Parsers ──────────────────────────────────────────────────────────────────

export function parseUniqueDetail(
  detail: string,
): { field: string; value: string } | null {
  const match = detail.match(/Key \((.+?)\)=\((.+?)\)/);
  if (!match) return null;
  return { field: match[1], value: match[2] };
}

export function parseFkDetail(
  detail: string,
): { field: string; value: string; table: string } | null {
  const match = detail.match(
    /Key \((.+?)\)=\((.+?)\) is not present in table "(.+?)"/,
  );
  if (!match) return null;
  return { field: match[1], value: match[2], table: match[3] };
}

export function parseFkDetailReferenced(
  detail: string,
): { field: string; value: string; table: string } | null {
  const match = detail.match(
    /Key \((.+?)\)=\((.+?)\) is still referenced from table "(.+?)"/,
  );
  if (!match) return null;
  return { field: match[1], value: match[2], table: match[3] };
}

export function parseCheckDetail(
  detail: string,
): { constraint: string } | null {
  const match = detail.match(/constraint "(.+?)"/);
  if (!match) return null;
  return { constraint: match[1] };
}

export function parseInvalidSyntaxDetail(
  message: string,
): { type: string; value: string } | null {
  const match = message.match(/invalid input syntax for type (.+?): "(.+?)"/);
  if (!match) return null;
  return { type: match[1], value: match[2] };
}

export function parseStringTooLongDetail(
  message: string,
): { maxLength: string } | null {
  const match = message.match(/character varying\((\d+)\)/);
  if (!match) return null;
  return { maxLength: match[1] };
}

// ─── Message Resolvers ────────────────────────────────────────────────────────

export function resolveUniqueMessage(
  constraint: string,
  detail: string,
): string {
  if (UNIQUE_CONSTRAINT_MESSAGES[constraint]) {
    return UNIQUE_CONSTRAINT_MESSAGES[constraint];
  }
  const parsed = parseUniqueDetail(detail);
  return parsed
    ? `"${parsed.field}" with value "${parsed.value}" already exists`
    : 'A duplicate value violates a unique constraint';
}

export function resolveFkMessage(constraint: string, detail: string): string {
  if (FK_CONSTRAINT_MESSAGES[constraint]) {
    return FK_CONSTRAINT_MESSAGES[constraint];
  }

  const parsedMissing = parseFkDetail(detail);
  if (parsedMissing) {
    return `"${parsedMissing.field}" with value "${parsedMissing.value}" does not exist in table "${parsedMissing.table}"`;
  }

  const parsedReferenced = parseFkDetailReferenced(detail);
  if (parsedReferenced) {
    return `Cannot delete: "${parsedReferenced.field}" with value "${parsedReferenced.value}" is still referenced by table "${parsedReferenced.table}"`;
  }

  return 'Referenced resource does not exist';
}

export function resolveCheckMessage(
  constraint: string | undefined,
  detail: string,
): string {
  if (constraint && CHECK_CONSTRAINT_MESSAGES[constraint]) {
    return CHECK_CONSTRAINT_MESSAGES[constraint];
  }
  const parsed = parseCheckDetail(detail);
  return parsed
    ? `Value violates check constraint "${parsed.constraint}"`
    : 'Value violates a database check constraint';
}

export function resolveNotNullMessage(column: string, table: string): string {
  return `Field "${column}" in "${table}" is required and cannot be null`;
}

export function resolveInvalidSyntaxMessage(message: string): string {
  const parsed = parseInvalidSyntaxDetail(message);
  return parsed
    ? `Invalid value "${parsed.value}", expected type ${parsed.type}`
    : 'Invalid input syntax, check the format of the provided values';
}

export function resolveStringTooLongMessage(message: string): string {
  const parsed = parseStringTooLongDetail(message);
  return parsed
    ? `Value is too long, maximum allowed length is ${parsed.maxLength} characters`
    : 'Value is too long for the target field';
}

export function resolveDeadlockMessage(): string {
  return 'A transaction conflict was detected, please retry the request';
}
