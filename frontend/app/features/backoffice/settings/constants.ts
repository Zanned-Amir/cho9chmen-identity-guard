import { useAppAbility } from "@/features/auth/AbilityContext";

/** Shared across every settings page (Figma node 566:12452's SubNav) — was
 * previously duplicated verbatim in each of the 7 stub pages. */
export const SETTINGS_SUBNAV = [
  {
    resource: "config",
    label: "Général",
    value: "general",
    to: "/backoffice/settings/general",
    exact: true,
  },
  {
    resource: "config",
    label: "Livraison",
    value: "delivery",
    to: "/backoffice/settings/delivery",
  },
  {
    resource: "config",
    label: "Taxes",
    value: "taxes",
    to: "/backoffice/settings/taxes",
  },
  {
    resource: "payments_config",
    label: "Paiements",
    value: "payments",
    to: "/backoffice/settings/payments",
  },
  {
    resource: "config",
    label: "Notifications",
    value: "notifications",
    to: "/backoffice/settings/notifications",
  },
  {
    resource: "event_subscription_config",
    label: "Abonnements",
    value: "event-subscriptions",
    to: "/backoffice/settings/event-subscriptions",
  },
  {
    resource: "security_config",
    label: "Sécurité",
    value: "security",
    to: "/backoffice/settings/security",
  },
  {
    label: "Profil",
    value: "profile",
    to: "/backoffice/settings/profile",
  },
];

/**
 * The settings tabs this user may actually open.
 *
 * A hook rather than a function taking an ability, so a page swaps
 * `SETTINGS_SUBNAV` for `useSettingsTabs()` and needs nothing else in
 * scope — several of these pages already have their own `ability` and
 * threading a second one through was how this got tangled.
 *
 * The static list originally left Général/Livraison/Taxes/Notifications
 * without a `resource` even though their pages each carry their own
 * `RequirePermission resource="config"` — every one of them showed to
 * every role and bounced on click, same failure "Sécurité"/"Développeur"
 * had before this hook existed at all. A tab that cannot be used is noise
 * at best and, on a page about security, an invitation to go looking.
 * Only "Profil" has no `resource` now, on purpose — it's the one tab
 * ungated on its own page too, so every internal user can always reach
 * it (see AdminSidebar's own settings-item comment).
 */
export function useSettingsTabs() {
  const ability = useAppAbility();

  return SETTINGS_SUBNAV.filter((tab) => {
    const resource = (tab as { resource?: string }).resource;
    return !resource || ability.can("read", resource);
  });
}
