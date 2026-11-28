import { api } from "@/lib/axios";
import type {
  SuspendUserPayload,
  ResetUserPasswordPayload,
} from "@/features/backoffice/types/account-actions";

// ─── Envelope helpers ──────────────────────────────────────────────────────
// Every response is wrapped as {data, server_meta} by the backend's global
// ResponseInterceptor. List endpoints additionally wrap their payload in
// nestjs-paginate's {data, meta, links} shape (or, for system-log, a
// hand-rolled equivalent — see backend/system-log.service.ts) — so a list
// call unwraps twice: response.data.data.data is the actual array.

interface Envelope<T> {
  data: T;
  server_meta: { success: boolean; statusCode: number; timestamp: string };
}

export interface PageMeta {
  itemsPerPage: number;
  totalItems: number;
  currentPage: number;
  totalPages: number;
}

export interface Page<T> {
  data: T[];
  meta: PageMeta;
}

const unwrap = <T>(promise: Promise<{ data: Envelope<T> }>) =>
  promise.then((response) => response.data.data);

export interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
  /** Maps to nestjs-paginate's `filter.<key>=<value>` query params — see
   * FilterPopover. A value of "all" (or absent) means "no filter". */
  filters?: Record<string, string>;
}

function toQueryParams(params: ListParams = {}) {
  const filterParams: Record<string, string> = {};
  for (const [key, value] of Object.entries(params.filters ?? {})) {
    if (value && value !== "all") filterParams[`filter.${key}`] = value;
  }

  return {
    page: params.page,
    limit: params.limit,
    search: params.search || undefined,
    ...filterParams,
  };
}

// ─── Shared types ──────────────────────────────────────────────────────────

export interface Role {
  id: number;
  name: string;
  label: string | null;
  description?: string | null;
  permissions: string[] | null;
  scopes: string[] | null;
  is_internal: boolean;
  /** Built-in/seeded role (super_admin, admin, ...) — can't be deleted,
   * in the backend (deleteRole) or the UI (no Supprimer action). */
  is_system: boolean;
  level: number;
  created_at: string;
  updated_at: string;
  /** Count of members currently assigned this role — absent on write
   * responses (create/update), present on list/get. */
  member_count?: number;
}

export interface Member {
  id: number;
  email: string;
  full_name: string;
  phone_number: string | null;
  status: string;
  is_verified: boolean;
  is_m2fa_enabled: boolean;
  last_login_at: string | null;
  suspended_at: string | null;
  suspension_ends_at: string | null;
  suspension_reason: string | null;
  created_at: string;
  deleted_at?: string | null;
  roles?: Role[];
}

// Every users/bulk/* endpoint processes each id independently (not one
// all-or-nothing transaction), so a batch can partially succeed — e.g.
// bulk hard-delete blocked on one member (associated orders/activity…)
// shouldn't undo the rest. Mirrors backend BulkActionResult (same shape
// products/customers already use on their own bulk endpoints).
export interface BulkActionResult {
  succeeded: number[];
  failed: { id: number; reason: string }[];
}

export interface TeamSession {
  id: number;
  user_id: number;
  is_active: boolean;
  device_type: string | null;
  device_fingerprint: string | null;
  ip_address: string | null;
  user_agent: string | null;
  scope: string | null;
  last_activity_at: string | null;
  revoked_at: string | null;
  revoke_reason: string | null;
  // Free-form context the backend attaches at session creation. Real
  // column on the entity, returned in full by GET /sessions/:id (no
  // restricted select) — it was simply never declared here, so the one
  // genuinely detailed field was invisible to the UI.
  meta_data: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
  user?: {
    id: number;
    full_name: string;
    email: string;
    roles?: { id: number; name: string; label: string | null }[];
  };
}

export interface AdminActivityLogEntry {
  id: number;
  actor_id: number | null;
  actor_name: string | null;
  actor_email: string | null;
  action: string;
  status: "success" | "failure" | "warning";
  target_type: string | null;
  target_id: string | null;
  target_label: string | null;
  message: string | null;
  ip_address: string | null;
  /** `changes` holds before and after values of the tracked fields;
   * `ids` lists the items of a bulk action; `params` fills the translated
   * message (a count, a reason, role names). `message` itself is a code
   * translated under activityLog.messages, or plain text on older rows. */
  metadata: {
    changes?: Record<string, { before: unknown; after: unknown }>;
    ids?: number[];
    params?: Record<string, unknown>;
    [key: string]: unknown;
  } | null;
  created_at: string;
}

export interface SystemLogEntry {
  level: "info" | "warn" | "error";
  service: string;
  message: string;
  req_id: string;
  method: string | null;
  path: string | null;
  status_code: number | null;
  duration_ms: number | null;
  stack: string | null;
  user_id: number | null;
  ip_address: string | null;
  created_at: string;
}

export interface SystemLogStats {
  requests: number;
  warnings: number;
  errors: number;
  since: string;
}

// ─── Members ────────────────────────────────────────────────────────────────

export interface InviteBackofficeMemberPayload {
  email: string;
  full_name: string;
  roles: number[];
  phone_number?: string;
}

// Re-exported under the feature's own names — same shape as the shared
// account-actions payloads (SuspendUserModal/ResetUserPasswordModal are
// shared with the Clients feature, since it's the same backend endpoint
// for a member or a customer), kept as aliases so nothing importing
// these two names elsewhere in team-role needs to change.
export type SuspendMemberPayload = SuspendUserPayload;
export type ResetMemberPasswordPayload = ResetUserPasswordPayload;

/** Mirrors UpdateUserDto exactly — email, password and roles are not in
 * it. Email has no update endpoint at all (changing a staff member's own
 * address is a self-service flow — Auth's send-change-email/confirm pair
 * — not something this admin-facing PATCH exposes); roles are set at
 * invite time and have no reassignment endpoint yet either. Status stays
 * off this form too: it's real API surface, but Suspendre/Réactiver
 * already own that transition with their own reason/duration fields —
 * exposing it here as a bare dropdown would let it bypass those. */
export interface UpdateMemberPayload {
  full_name?: string;
  phone_number?: string;
  is_verified?: boolean;
  is_m2fa_enabled?: boolean;
}

/** What GET /users/email-availability answers. */
export type EmailAvailability =
  | { exists: false }
  | {
      exists: true;
      id: number;
      full_name: string;
      email: string;
      phone_number: string | null;
      is_internal: boolean;
      is_deleted: boolean;
    };

export const membersApi = {
  checkEmailAvailability: (email: string) =>
    unwrap<EmailAvailability>(api.get("/users/email-availability", { params: { email } })),

  list: (params?: ListParams & { includeDeleted?: boolean }) =>
    unwrap<Page<Member>>(
      api.get("/users", {
        params: {
          ...toQueryParams(params),
          include_roles: true,
          include_deleted: params?.includeDeleted || undefined,
        },
      }),
    ),

  get: (id: number) =>
    unwrap<Member>(api.get(`/users/${id}`, { params: { include_roles: true } })),

  invite: (payload: InviteBackofficeMemberPayload) =>
    unwrap<void>(api.post("/users/invite/backoffice-member", payload)),

  update: (id: number, payload: UpdateMemberPayload) =>
    unwrap<Member>(api.patch(`/users/${id}`, payload)),

  remove: (id: number) => unwrap<void>(api.delete(`/users/${id}/soft`)),

  restore: (id: number) => unwrap<void>(api.post(`/users/${id}/restore`)),

  hardDelete: (id: number) => unwrap<void>(api.delete(`/users/${id}/hard`)),

  // Bulk actions — one request for the whole selection instead of firing
  // N individual delete/restore calls. Hits the members-scoped endpoints
  // (backend rejects any id that isn't an internal/staff account).
  bulkSoftDelete: (ids: number[]) =>
    unwrap<BulkActionResult>(api.post("/users/bulk/members/soft-delete", { ids })),

  bulkHardDelete: (ids: number[]) =>
    unwrap<BulkActionResult>(api.post("/users/bulk/members/hard-delete", { ids })),

  bulkRestore: (ids: number[]) =>
    unwrap<BulkActionResult>(api.post("/users/bulk/members/restore", { ids })),

  suspend: (id: number, payload: SuspendMemberPayload) =>
    unwrap<void>(api.post(`/users/${id}/suspend`, payload)),

  unsuspend: (id: number) => unwrap<void>(api.post(`/users/${id}/unsuspend`)),

  // Manual reset changes the password immediately; auto-generate has the
  // backend generate + email a temporary one instead — either way no
  // plaintext password ever comes back in the response (see
  // UsersService.resetUserPassword).
  resetPassword: (id: number, payload: ResetMemberPasswordPayload) =>
    unwrap<{ message: string }>(api.post(`/users/${id}/reset-password`, payload)),

  // Separate from `update` above — the backend gates this on its own
  // assign_role permission (admin/super_admin only by default), not
  // users:update, so a role that can edit a member's name/phone doesn't
  // automatically get to hand out roles too.
  assignRoles: (id: number, role_ids: number[]) =>
    unwrap<Member>(api.patch(`/users/${id}/roles`, { role_ids })),
};

// ─── Roles ──────────────────────────────────────────────────────────────────

export interface RolePayload {
  name: string;
  label?: string | null;
  description?: string | null;
  permissions?: string[] | null;
  scopes?: string[] | null;
}

export const rolesApi = {
  // Team & Roles only ever manages backoffice roles — customer-facing roles
  // (storefront accounts) are filtered out server-side so they never show up
  // in the roles list or in the member-invite role picker.
  list: (params?: ListParams) =>
    unwrap<Page<Role>>(
      api.get("/users/roles", {
        params: { ...toQueryParams(params), "filter.is_internal": true },
      }),
    ),

  get: (id: number) => unwrap<Role>(api.get(`/users/roles/${id}`)),

  create: (payload: RolePayload) =>
    unwrap<Role>(api.post("/users/roles", payload)),

  update: (id: number, payload: Partial<RolePayload>) =>
    unwrap<Role>(api.patch(`/users/roles/${id}`, payload)),

  // replacement_role_id is only required when the role still has members —
  // the backend rejects the delete with a 400 if members exist and it's
  // omitted, but a role with zero members can be deleted directly.
  remove: (id: number, replacement_role_id?: number) =>
    unwrap<void>(
      api.delete(`/users/roles/${id}`, {
        data: replacement_role_id ? { replacement_role_id } : {},
      }),
    ),
};

// ─── Sessions ───────────────────────────────────────────────────────────────

// Must match one of SESSION_REVOC_R's values (backend/sessions/types/session.types.ts)
// — the endpoint validates revoke_reason against that fixed enum.
const ADMIN_REVOCATION_REASON = "admin_revocation";

export const sessionsApi = {
  list: (params?: ListParams) =>
    unwrap<Page<TeamSession>>(api.get("/sessions", { params: toQueryParams(params) })),

  get: (id: number) => unwrap<TeamSession>(api.get(`/sessions/${id}`)),

  /** The admin's own currently-active session — used to flag "Cet appareil"
   * in the sessions table and to block self-revocation from that row. */
  getCurrent: () =>
    unwrap<TeamSession>(api.get("/sessions/user/me/current")),

  listByUser: (user_id: number, params?: ListParams) =>
    unwrap<Page<TeamSession>>(
      api.get(`/sessions/user/${user_id}`, { params: toQueryParams(params) }),
    ),

  /** Self-service — the caller's own sessions, no `session` permission
   * required (unlike listByUser). Used by the Security settings page. */
  listMine: (params?: ListParams) =>
    unwrap<Page<TeamSession>>(
      api.get("/sessions/user/me", { params: toQueryParams(params) }),
    ),

  /** Self-service revoke of one of the caller's OWN other sessions —
   * guarded server-side (RevokeSessionGuard) against revoking the current
   * one, no `session` permission required. */
  revokeMine: (id: number) =>
    unwrap<TeamSession>(api.delete(`/sessions/user/me/${id}`)),

  revoke: (id: number) =>
    unwrap<TeamSession>(
      api.post(`/sessions/${id}/revoke`, {
        revoke_reason: ADMIN_REVOCATION_REASON,
      }),
    ),

  revokeAllForUser: (user_id: number, include_current_session = true) =>
    unwrap<TeamSession[]>(
      api.post(`/sessions/user/${user_id}/revoke`, {
        revoke_reason: ADMIN_REVOCATION_REASON,
        include_current_session,
      }),
    ),

  /** Global "Tout déconnecter" — revokes every active session across the
   * whole backoffice. `include_current_session: false` is the "Tout
   * déconnecter sauf cet appareil" variant. */
  revokeAll: (include_current_session: boolean) =>
    unwrap<boolean>(
      api.post("/sessions/revoked/all", { include_current_session }),
    ),
};

// ─── Admin activity log (Journal d'activité) ────────────────────────────────

export const adminActivityLogApi = {
  list: (params?: ListParams) =>
    unwrap<Page<AdminActivityLogEntry>>(
      api.get("/admin-activity-log", { params: toQueryParams(params) }),
    ),
};

// ─── System log (Logs système) ───────────────────────────────────────────────

export interface SystemLogListParams extends ListParams {
  level?: "info" | "warn" | "error";
  service?: string;
  since?: string; // ISO timestamp
}

export const systemLogApi = {
  list: (params?: SystemLogListParams) =>
    unwrap<Page<SystemLogEntry>>(
      api.get("/system-log", {
        params: {
          ...toQueryParams(params),
          level: params?.level,
          service: params?.service,
          since: params?.since,
        },
      }),
    ),

  stats: () => unwrap<SystemLogStats>(api.get("/system-log/stats")),
};
