import type { TFunction } from "i18next";
import { PERMISSION_CATALOG, ALL_CATALOG_PERMISSIONS } from "./permission-catalog";

/**
 * Highest `level` among a set of roles — mirrors the backend's
 * getMaxRoleLevel (backend/src/modules/identity/users/types/users.types.ts),
 * used here to keep the invite role picker from ever offering a role the
 * backend's UserLevelGuard / inviteBackoffice check would reject anyway.
 */
export function getMaxRoleLevel(roles?: { level: number }[] | null): number {
  if (!roles || roles.length === 0) return 0;
  return Math.max(...roles.map((role) => role.level));
}

/**
 * Human-readable "Accès : ..." summary for a role card — mirrors the Figma
 * "Rôles & permissions" cards (e.g. "Commandes · Produits · Marketing",
 * "Contenu · Produits (lecture)", "Toutes les permissions"). Groups the
 * role's raw "resource:action" permission strings back into the UI modules
 * from permission-catalog.ts.
 */
export function summarizeRoleAccess(permissions: string[] | null | undefined): string {
  if (!permissions || permissions.length === 0) return "Aucun accès";

  const permissionSet = new Set(permissions);

  if (ALL_CATALOG_PERMISSIONS.every((p) => permissionSet.has(p))) {
    return "Toutes les permissions";
  }

  const covered: string[] = [];
  let allReadOnly = true;

  for (const group of PERMISSION_CATALOG) {
    for (const mod of group.modules) {
      const actionsPresent = mod.actions.filter((action) =>
        permissionSet.has(`${mod.key}:${action.key}`),
      );
      if (actionsPresent.length === 0) continue;

      const isReadOnly =
        actionsPresent.length === 1 && actionsPresent[0].key === "read";
      if (!isReadOnly) allReadOnly = false;
      covered.push(isReadOnly ? `${mod.label} (lecture)` : mod.label);
    }
  }

  if (covered.length === 0) return "Aucun accès";
  if (allReadOnly && covered.length >= 5) return "Lecture seule sur tous les modules";

  const MAX_MODULES_SHOWN = 3;
  if (covered.length > MAX_MODULES_SHOWN) {
    const shown = covered
      .slice(0, MAX_MODULES_SHOWN)
      .map((label) => label.replace(" (lecture)", ""));
    return `${shown.join(" · ")} +${covered.length - MAX_MODULES_SHOWN}`;
  }

  return covered.join(" · ");
}

/**
 * Small, dependency-free relative-time formatter matching the "Il y a 2
 * min" / "Hier" / "Il y a 3 j" style used across Team & Roles tables — the
 * project doesn't otherwise pull in a date library for the frontend.
 */
export function formatRelativeTime(date: string | Date | null): string {
  if (!date) return "Jamais";

  const then = new Date(date).getTime();
  const now = Date.now();
  const diffMs = now - then;
  const diffMin = Math.floor(diffMs / 60_000);

  if (diffMin < 1) return "À l'instant";
  if (diffMin < 60) return `Il y a ${diffMin} min`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Il y a ${diffHours} h`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Hier";
  if (diffDays < 7) return `Il y a ${diffDays} j`;

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 5) return `Il y a ${diffWeeks} sem.`;

  return new Date(date).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export type MemberDisplayStatus = "active" | "invited" | "suspended" | "disabled";

export function resolveMemberDisplayStatus(member: {
  status: string;
  is_verified: boolean;
  last_login_at: string | null;
}): MemberDisplayStatus {
  if (member.status === "suspended") return "suspended";
  if (member.status === "deactivated" || member.status === "soft_deleted") {
    return "disabled";
  }
  if (!member.is_verified && !member.last_login_at) return "invited";
  return "active";
}

export const MEMBER_STATUS_LABELS: Record<MemberDisplayStatus, string> = {
  active: "Actif",
  invited: "Invité",
  suspended: "Suspendu",
  disabled: "Désactivé",
};

export const MEMBER_STATUS_CLASSNAMES: Record<MemberDisplayStatus, string> = {
  active: "text-success",
  invited: "text-warning",
  suspended: "text-error",
  disabled: "text-foreground-muted",
};

// ─── Journal d'activité (admin activity log) ────────────────────────────────
// Maps the backend's ActivityLogAction enum values
// (backend/src/modules/identity/auth/types/auth.types.ts) to the French
// verb phrase and badge shown in the journal.

export type ActivityBadgeTone = "info" | "success" | "warning" | "error" | "neutral";

interface ActivityDisplay {
  verb: string; // e.g. "A invité un membre"
  badgeLabel: string; // e.g. "Invitation"
  tone: ActivityBadgeTone;
}

const ACTIVITY_DISPLAY: Record<string, ActivityDisplay> = {
  login: { verb: "S'est connecté", badgeLabel: "Connexion", tone: "neutral" },
  logout: { verb: "S'est déconnecté", badgeLabel: "Connexion", tone: "neutral" },
  failed_login: { verb: "Tentative de connexion échouée", badgeLabel: "Sécurité", tone: "error" },
  security_alert: { verb: "Alerte de sécurité", badgeLabel: "Sécurité", tone: "error" },
  password_change: { verb: "A modifié le mot de passe", badgeLabel: "Mise à jour", tone: "info" },
  email_change: { verb: "A modifié l'e-mail", badgeLabel: "Mise à jour", tone: "info" },
  mfa_enabled: { verb: "A activé la 2FA", badgeLabel: "Mise à jour", tone: "info" },
  mfa_disabled: { verb: "A désactivé la 2FA", badgeLabel: "Mise à jour", tone: "info" },
  profile_update: { verb: "A modifié le profil", badgeLabel: "Mise à jour", tone: "info" },
  settings_update: { verb: "A modifié les paramètres", badgeLabel: "Mise à jour", tone: "info" },
  member_invited: { verb: "A invité un membre", badgeLabel: "Invitation", tone: "warning" },
  // "compte", not "membre" — these four also fire for customer accounts
  // (Backoffice > Clients uses the same suspend/unsuspend/soft-delete
  // endpoints as Équipe & rôles), not just staff.
  member_removed: { verb: "A supprimé un compte", badgeLabel: "Suppression", tone: "error" },
  member_suspended: { verb: "A suspendu un compte", badgeLabel: "Mise à jour", tone: "info" },
  member_unsuspended: { verb: "A réactivé un compte", badgeLabel: "Mise à jour", tone: "info" },
  role_created: { verb: "A créé un rôle", badgeLabel: "Création", tone: "success" },
  role_change: { verb: "A modifié le rôle", badgeLabel: "Mise à jour", tone: "info" },
  role_deleted: { verb: "A supprimé un rôle", badgeLabel: "Suppression", tone: "error" },
  session_revoked: { verb: "A déconnecté une session", badgeLabel: "Suppression", tone: "error" },
  sessions_revoked_bulk: { verb: "A déconnecté plusieurs sessions", badgeLabel: "Suppression", tone: "error" },
  resource_create: { verb: "A créé un élément", badgeLabel: "Création", tone: "success" },
  resource_update: { verb: "A modifié un élément", badgeLabel: "Mise à jour", tone: "info" },
  resource_delete: { verb: "A supprimé un élément", badgeLabel: "Suppression", tone: "error" },
  export: { verb: "A exporté des données", badgeLabel: "Export", tone: "neutral" },
  import: { verb: "A importé des données", badgeLabel: "Import", tone: "neutral" },
  permission_change: { verb: "A modifié des permissions", badgeLabel: "Mise à jour", tone: "info" },
  register: { verb: "A créé un compte", badgeLabel: "Création", tone: "success" },
};

export function resolveActivityDisplay(action: string): ActivityDisplay {
  return (
    ACTIVITY_DISPLAY[action] ?? {
      verb: action,
      badgeLabel: "Autre",
      tone: "neutral",
    }
  );
}

// ─── Journal targets ────────────────────────────────────────────────────────
// What each backend `target_type` is called in a sentence ("le produit"),
// in the type filter ("Produit"), and where it opens in the backoffice.

interface ActivityTarget {
  label: string;
  noun: string;
  path?: (id: string) => string;
}

export const ACTIVITY_TARGETS: Record<string, ActivityTarget> = {
  product: { label: "Produit", noun: "le produit", path: (id) => `/backoffice/products/${id}` },
  category: { label: "Catégorie", noun: "la catégorie", path: () => "/backoffice/products/categories" },
  brand: { label: "Marque", noun: "la marque", path: () => "/backoffice/products/brands" },
  supplier: { label: "Fournisseur", noun: "le fournisseur", path: () => "/backoffice/products/suppliers" },
  attribute: { label: "Attribut", noun: "l’attribut", path: () => "/backoffice/products/attributes" },
  badge: { label: "Badge", noun: "le badge", path: () => "/backoffice/products/badges" },
  tag: { label: "Étiquette", noun: "l’étiquette" },
  stock: { label: "Stock", noun: "le stock", path: () => "/backoffice/products/inventaire" },
  stock_movement: { label: "Mouvement de stock", noun: "un mouvement de stock", path: () => "/backoffice/products/inventaire/mouvements" },
  review: { label: "Avis", noun: "l’avis", path: () => "/backoffice/products/avis" },
  coupon: { label: "Promotion", noun: "la promotion", path: (id) => `/backoffice/marketing/promotions/${id}/edit` },
  campaign: { label: "Campagne", noun: "la campagne", path: (id) => `/backoffice/marketing/campagnes/${id}` },
  gift_card: { label: "Carte cadeau", noun: "la carte cadeau", path: (id) => `/backoffice/marketing/cartes-cadeaux/${id}` },
  tracked_link: { label: "Lien traçable", noun: "le lien traçable", path: (id) => `/backoffice/marketing/tracked-links/${id}` },
  short_link: { label: "Lien court", noun: "le lien court", path: (id) => `/backoffice/short-links/${id}` },
  page: { label: "Page", noun: "la page", path: (id) => `/backoffice/content/pages/${id}` },
  blog_post: { label: "Article", noun: "l’article", path: (id) => `/backoffice/content/blog/${id}` },
  menu_item: { label: "Menu", noun: "le lien de menu", path: () => "/backoffice/content/menus" },
  media: { label: "Fichier", noun: "le fichier", path: () => "/backoffice/content/mediatheque" },
  onboarding_style: { label: "Style d’accueil", noun: "le style", path: () => "/backoffice/content/onboarding" },
  seo: { label: "Référencement", noun: "le référencement" },
  banner: { label: "Bannière", noun: "la bannière", path: () => "/backoffice/customize" },
  hero_slide: { label: "Diapositive", noun: "la diapositive", path: () => "/backoffice/customize" },
  homepage: { label: "Page d’accueil", noun: "la page d’accueil", path: () => "/backoffice/customize" },
  homepage_section: { label: "Section d’accueil", noun: "la section", path: () => "/backoffice/customize" },
  homepage_template: { label: "Modèle d’accueil", noun: "le modèle", path: () => "/backoffice/customize" },
  storefront_config: { label: "Apparence", noun: "l’apparence de la boutique", path: () => "/backoffice/customize" },
  search: { label: "Recherche", noun: "la recherche", path: () => "/backoffice/search" },
  search_pin: { label: "Épinglage", noun: "l’épinglage", path: () => "/backoffice/search" },
  search_synonym: { label: "Synonyme", noun: "le synonyme", path: () => "/backoffice/search" },
  user: { label: "Compte", noun: "le compte" },
  role: { label: "Rôle", noun: "le rôle", path: (id) => `/backoffice/team/roles/${id}` },
  session: { label: "Session", noun: "la session", path: (id) => `/backoffice/team/sessions/${id}` },
  api_key: { label: "Clé API", noun: "la clé API", path: (id) => `/backoffice/developer/api-keys/${id}` },
  tax_rule: { label: "Taxe", noun: "la règle de taxe", path: () => "/backoffice/settings/taxes" },
  shipper: { label: "Transporteur", noun: "le transporteur", path: () => "/backoffice/settings/delivery" },
  shipping_zone: { label: "Zone de livraison", noun: "la zone de livraison", path: () => "/backoffice/settings/delivery" },
  store_config: { label: "Paramètres", noun: "les paramètres de la boutique", path: () => "/backoffice/settings/general" },
  event_subscription: { label: "Abonnement", noun: "l’abonnement", path: () => "/backoffice/settings/event-subscriptions" },
  event_subscription_type: { label: "Type d’abonnement", noun: "le type d’abonnement", path: () => "/backoffice/settings/event-subscriptions" },
  notification: { label: "Notification", noun: "la notification" },
  payment: { label: "Paiement", noun: "le paiement", path: () => "/backoffice/sales/payments" },
  analytics: { label: "Statistiques", noun: "les statistiques", path: () => "/backoffice/analytics" },
};

const TARGET_VERBS: Record<string, string> = {
  resource_create: "A créé",
  resource_update: "A modifié",
  resource_delete: "A supprimé",
  settings_update: "A modifié",
  import: "A importé",
  export: "A exporté",
};

interface DescribableEntry {
  action: string;
  target_type: string | null;
  target_label: string | null;
  metadata: { ids?: number[] } | null;
}

/** "A modifié le produit « Vase Marine »", falling back to the generic
 * verb for actions that are not about one item (login, 2FA…). */
export function describeActivity(
  entry: DescribableEntry,
  { withTarget = true }: { withTarget?: boolean } = {},
): string {
  const target = entry.target_type ? ACTIVITY_TARGETS[entry.target_type] : undefined;
  const verb = TARGET_VERBS[entry.action];
  if (!target || !verb) return resolveActivityDisplay(entry.action).verb;

  const bulkCount = entry.metadata?.ids?.length;
  if (bulkCount) {
    return `${verb} ${bulkCount} élément${bulkCount > 1 ? "s" : ""} (${target.label.toLowerCase()})`;
  }
  if (!withTarget) return `${verb} ${target.noun}`;
  return entry.target_label
    ? `${verb} ${target.noun} « ${entry.target_label} »`
    : `${verb} ${target.noun}`;
}

export function activityTargetPath(entry: {
  target_type: string | null;
  target_id: string | null;
}): string | null {
  const target = entry.target_type ? ACTIVITY_TARGETS[entry.target_type] : undefined;
  if (!target?.path) return null;
  return target.path(entry.target_id ?? "");
}

const CHANGE_FIELD_LABELS: Record<string, string> = {
  name: "Nom",
  title: "Titre",
  sku: "Référence",
  barcode: "Code-barres",
  code: "Code",
  selling_price: "Prix de vente",
  cost_price: "Coût d’achat",
  discount_type: "Type de remise",
  discount_value: "Remise",
  status: "Statut",
  is_visible: "Visible",
  is_active: "Actif",
  brand_id: "Marque",
  parent_id: "Catégorie parente",
  quantity: "Stock",
};

const CHANGE_VALUE_LABELS: Record<string, string> = {
  active: "Actif",
  draft: "Brouillon",
  archived: "Archivé",
  published: "Publié",
  percentage: "Pourcentage",
  fixed: "Montant fixe",
};

function formatChangeValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "vide";
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  if (field.endsWith("_id")) return `n° ${String(value)}`;
  const text = String(value);
  return CHANGE_VALUE_LABELS[text] ?? text;
}

interface MessageEntry {
  message: string | null;
  metadata: { params?: Record<string, unknown> } | null;
}

/**
 * The entry's message in the reader's language. The backend stores a
 * code (e.g. "moved_to_trash") with its values in metadata.params; rows
 * written before codes existed hold plain text, shown as it is.
 */
export function formatActivityMessage(t: TFunction, entry: MessageEntry): string | null {
  if (!entry.message) return null;
  const params = entry.metadata?.params ?? {};
  const count = params.count ?? params.children_count;
  return t(`activityLog.messages.${entry.message}`, {
    ...params,
    ...(count !== undefined ? { count: Number(count) } : {}),
    from: params.from || t("activityLog.noRole"),
    defaultValue: entry.message,
  });
}

/** A free-text reason typed by the admin (suspension, session sign-out). */
export function formatActivityReason(t: TFunction, entry: MessageEntry): string | null {
  const reason = entry.metadata?.params?.reason;
  return typeof reason === "string" && reason.trim()
    ? t("activityLog.reason", { reason: reason.trim() })
    : null;
}

/** Tracked before and after values, as "Prix de vente : 79 → 89". */
export function formatActivityChanges(
  changes: Record<string, { before: unknown; after: unknown }> | undefined,
): string[] {
  if (!changes) return [];
  return Object.entries(changes).map(
    ([field, change]) =>
      `${CHANGE_FIELD_LABELS[field] ?? field} : ${formatChangeValue(field, change.before)} → ${formatChangeValue(field, change.after)}`,
  );
}
