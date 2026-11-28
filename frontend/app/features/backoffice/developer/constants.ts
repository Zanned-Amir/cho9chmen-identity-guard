import { useAppAbility } from "@/features/auth/AbilityContext";

/**
 * The "Développeur" section's own SubNav.
 *
 * This started as a single tab inside Paramètres, but it never belonged
 * there: the settings tabs are things a shop owner configures (delivery,
 * taxes, payments), while this is the technical surface — maintenance
 * mode, the checkout and contact-form kill switches, mail/SMS channel
 * pause. Different audience, different permission, and a growing one, so
 * it gets a top-level sidebar entry and a subnav of its own rather than
 * making Paramètres longer every time something technical is added.
 *
 * Adding the next developer page is one entry here plus a route — the
 * section was built this way so nothing else has to move.
 *
 * Shape and gating mirror SETTINGS_SUBNAV exactly — see its comment for
 * why the `resource` on each tab matters (a tab you cannot open is noise
 * at best, and on technical controls an invitation to go looking).
 */
export const DEVELOPER_SUBNAV = [
  {
    resource: "maintenance_config",
    label: "Général",
    value: "general",
    to: "/backoffice/developer",
    exact: true,
  },
  {
    resource: "api_key",
    label: "Clés API",
    value: "api-keys",
    to: "/backoffice/developer/api-keys",
  },
  {
    // system-log, not maintenance_config: this page reports on the
    // machine, and whoever may read the logs is who is meant to be
    // diagnosing it. The API gates it the same way.
    resource: "system-log",
    label: "État des services",
    value: "service-status",
    to: "/backoffice/developer/service-status",
  },
];

/** The developer tabs this user may actually open. */
export function useDeveloperTabs() {
  const ability = useAppAbility();

  return DEVELOPER_SUBNAV.filter((tab) => {
    const resource = (tab as { resource?: string }).resource;
    return !resource || ability.can("read", resource);
  });
}
