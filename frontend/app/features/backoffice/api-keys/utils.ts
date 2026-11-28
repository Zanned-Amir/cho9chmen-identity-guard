import type { ApiKey, ApiKeyPermission } from "./api";

/**
 * The matrix works in flat `resource:action` strings (the same shape the
 * roles matrix uses); the API takes grouped `{ resource, actions }`.
 * These two convert between them, in one place, so the create and edit
 * pages cannot disagree about the format.
 */
export function toApiKeyPermissions(flat: Set<string>): ApiKeyPermission[] {
  const grouped = new Map<string, string[]>();

  for (const entry of flat) {
    const separator = entry.indexOf(":");
    if (separator < 0) continue;
    const resource = entry.slice(0, separator);
    const action = entry.slice(separator + 1);
    if (!resource || !action) continue;

    const actions = grouped.get(resource);
    if (actions) actions.push(action);
    else grouped.set(resource, [action]);
  }

  return [...grouped].map(([resource, actions]) => ({ resource, actions }));
}

export function fromApiKeyPermissions(key: ApiKey | undefined): Set<string> {
  const flat = new Set<string>();
  for (const grant of key?.permissions ?? []) {
    for (const action of grant.actions) flat.add(`${grant.resource}:${action}`);
  }
  return flat;
}
