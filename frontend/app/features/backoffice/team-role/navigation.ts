/** Tabs shared by every Équipe & rôles page. A tab only shows to users
 * holding the permission its page requires. */
export const TEAM_ROLE_SUBNAV = [
  {
    label: "Membres",
    value: "membres",
    to: "/backoffice/team/members",
    exact: true,
    permissions: [{ action: "read", resource: "users" }],
  },
  {
    label: "Rôles",
    value: "roles",
    to: "/backoffice/team/roles",
    permissions: [{ action: "read", resource: "roles" }],
  },
  {
    label: "Sessions",
    value: "sessions",
    to: "/backoffice/team/sessions",
    permissions: [{ action: "read", resource: "sessions" }],
  },
  {
    label: "API",
    value: "api",
    to: "/backoffice/team/system-logs",
    permissions: [{ action: "read", resource: "system-log" }],
  },
];
