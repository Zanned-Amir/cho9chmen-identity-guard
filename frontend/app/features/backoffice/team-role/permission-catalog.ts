/**
 * UI-friendly grouping of the backend's real RESSOURCE/ACTION enums
 * (backend/src/modules/identity/auth/types/auth.types.ts) — every
 * "resource:action" string granted here is one nestjs-paginate/
 * @Permissions() actually checks. Kept in sync manually since the backend
 * enums aren't exposed over the API; if a new resource/action is added
 * there, add it here too.
 */

export interface PermissionCatalogAction {
  key: string; // ACTION value
  label: string;
}

export interface PermissionCatalogModule {
  key: string; // RESSOURCE value
  label: string;
  actions: PermissionCatalogAction[];
}

export interface PermissionCatalogGroup {
  key: string;
  label: string;
  modules: PermissionCatalogModule[];
}

const A = {
  create: { key: "create", label: "Créer" },
  read: { key: "read", label: "Lire" },
  update: { key: "update", label: "Modifier" },
  delete: { key: "delete", label: "Supprimer" },
  manage: { key: "manage", label: "Gérer" },
  restore: { key: "restore", label: "Restaurer" },
  suspend: { key: "suspend", label: "Suspendre" },
  unsuspend: { key: "unsuspend", label: "Réactiver" },
  assign_role: { key: "assign_role", label: "Changer le rôle" },
};

const CRUD = [A.create, A.read, A.update, A.delete];

export const PERMISSION_CATALOG: PermissionCatalogGroup[] = [
  {
    key: "guard",
    label: "Identity Guard",
    modules: [
      // Brand registry, guard policy and aggregate counters (backoffice).
      { key: "security", label: "Protection (marques, politique, statistiques)", actions: [A.read, A.update, A.manage] },
    ],
  },
  {
    key: "team",
    label: "Équipe & sécurité",
    modules: [
      {
        key: "users",
        label: "Utilisateurs",
        actions: [A.create, A.read, A.update, A.delete, A.restore, A.suspend, A.unsuspend, A.assign_role],
      },
      { key: "roles", label: "Rôles", actions: CRUD },
      { key: "sessions", label: "Sessions", actions: [A.read, A.delete, A.manage] },
      { key: "admin-activity-log", label: "Journal d'activité", actions: [A.read] },
      { key: "system-log", label: "Logs système", actions: [A.read] },
      { key: "teams", label: "Équipes", actions: CRUD },
      { key: "security_config", label: "Sécurité & config", actions: [A.manage] },
      { key: "me", label: "Mon compte", actions: [A.read, A.update, A.delete, A.restore] },
      { key: "m2fa", label: "Authentification à deux facteurs", actions: [A.update] },
      { key: "auth_settings", label: "Paramètres d'authentification", actions: [A.update] },
    ],
  },
  {
    key: "organizations",
    label: "Entreprises",
    modules: [
      { key: "organization", label: "Entreprises clientes", actions: [A.read, A.update, A.delete, A.restore] },
      { key: "organization_request", label: "Demandes de création", actions: [A.read, A.update] },
    ],
  },
  {
    key: "platform",
    label: "Plateforme",
    modules: [
      { key: "admin", label: "Administration", actions: [A.create, A.read, A.delete] },
      { key: "config", label: "Configuration", actions: [...CRUD, A.manage] },
      { key: "notifications_config", label: "Notifications & config", actions: [A.manage] },
      { key: "maintenance_config", label: "Maintenance & config", actions: [A.manage] },
      { key: "api_key", label: "Clés API", actions: [A.read, A.manage] },
      { key: "file", label: "Fichiers", actions: CRUD },
      { key: "notification", label: "Notifications", actions: [A.read, A.update, A.delete] },
      { key: "oauth_account", label: "Comptes connectés", actions: [A.read, A.update, A.delete] },
    ],
  },
];

/** Flat list of every "resource:action" string this catalog can produce. */
export const ALL_CATALOG_PERMISSIONS: string[] = PERMISSION_CATALOG.flatMap(
  (group) =>
    group.modules.flatMap((mod) =>
      mod.actions.map((action) => `${mod.key}:${action.key}`),
    ),
);

/**
 * Applies one checkbox toggle to a role's permission set.
 *
 * Mirrors the matrix's own read logic (RolePermissionsSection's
 * hasEffectivePermission: a role showing `resource:manage` reads every
 * one of that resource's checkboxes as checked). Without this, unchecking
 * a single granular action on a role that only holds the module's
 * `manage` wildcard was a no-op — `next.delete("resource:delete")` has
 * nothing to delete, `manage` still covers it, and the checkbox re-checks
 * itself on the next render. Instead, carve the action out: expand
 * `manage` into that module's other explicit actions (minus the one being
 * unchecked) and drop the wildcard, so the uncheck actually sticks.
 */
export function applyPermissionToggle(
  current: Set<string>,
  moduleKey: string,
  actionKey: string,
  checked: boolean,
): Set<string> {
  const permKey = `${moduleKey}:${actionKey}`;
  const next = new Set(current);

  if (checked) {
    next.add(permKey);
    return next;
  }

  const manageKey = `${moduleKey}:manage`;
  if (actionKey !== "manage" && !next.has(permKey) && next.has(manageKey)) {
    const module = PERMISSION_CATALOG.flatMap((group) => group.modules).find(
      (mod) => mod.key === moduleKey,
    );
    for (const action of module?.actions ?? []) {
      if (action.key === "manage" || action.key === actionKey) continue;
      next.add(`${moduleKey}:${action.key}`);
    }
    next.delete(manageKey);
    return next;
  }

  next.delete(permKey);
  return next;
}
