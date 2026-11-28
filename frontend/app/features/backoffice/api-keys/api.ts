import { api } from "@/lib/axios";

interface Envelope<T> {
  data: T;
  server_meta: { success: boolean; statusCode: number; timestamp: string };
}

const unwrap = <T>(promise: Promise<{ data: Envelope<T> }>) =>
  promise.then((response) => response.data.data);

/** nestjs-paginate's envelope, same shape every other list here uses. */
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

export interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
}

/** Mirrors the backend's `{ resource, actions }` grant — the same shape
 * roles use internally, over a deliberately separate vocabulary. */
export interface ApiKeyPermission {
  resource: string;
  actions: string[];
}

export interface ApiKey {
  id: number;
  /** The public half of the credential, in full. Safe to show: only
   * the secret half is confidential, and having this lets an admin
   * match a key against their access logs. */
  key_id: string;
  label: string;
  /** `tec_live_a1b2c3` — enough to recognise a key, never enough to use it. */
  display_prefix: string;
  environment: "live" | "test";
  permissions: ApiKeyPermission[];
  status: "active" | "disabled" | "revoked";
  expires_at: string | null;
  allowed_ips: string[];
  last_used_at: string | null;
  last_used_ip: string | null;
  revoked_at: string | null;
  revoked_reason: string | null;
  created_at: string;
}

/** Only ever returned by create and rotate: `key` is the one and only
 * time the full secret exists outside the consumer's config. */
export interface IssuedApiKey extends ApiKey {
  key: string;
}

export interface ApiKeyEndpoint {
  method: string;
  path: string;
  permissions: ApiKeyPermission[];
}

/** Generated from the decorators on the real controllers, so the grant
 * matrix cannot drift from what the API actually enforces. */
export interface ApiKeyCapability {
  resource: string;
  actions: string[];
  endpoints: ApiKeyEndpoint[];
  /** Set for grants that enrich responses rather than unlock routes
   * (images), so the matrix can explain a row with no endpoints. */
  description?: string;
}

export interface ApiKeyUsage {
  today: number;
  last7Days: number;
  errorsToday: number;
  rateLimitedToday: number;
  perDay: { date: string; requests: number; errors: number }[];
  topEndpoints: { endpoint: string; requests: number }[];
}

export interface CreateApiKeyPayload {
  label: string;
  permissions: ApiKeyPermission[];
  environment?: "live" | "test";
  /** Lifetime in days, capped at 365 by the server. */
  expires_in_days?: number;
  allowed_ips?: string[];
}

export const apiKeysApi = {
  list: (params: ListParams = {}) =>
    unwrap<Page<ApiKey>>(
      api.get("/api-keys", {
        params: {
          page: params.page,
          limit: params.limit,
          search: params.search || undefined,
          sortBy: params.sortBy,
        },
      }),
    ),

  capabilities: () =>
    unwrap<{ capabilities: ApiKeyCapability[]; endpoints: ApiKeyEndpoint[] }>(
      api.get("/api-keys/capabilities"),
    ),

  get: (id: number) => unwrap<ApiKey>(api.get(`/api-keys/${id}`)),

  usage: (id: number) => unwrap<ApiKeyUsage>(api.get(`/api-keys/${id}/usage`)),

  create: (payload: CreateApiKeyPayload) =>
    unwrap<IssuedApiKey>(api.post("/api-keys", payload)),

  update: (id: number, payload: Partial<CreateApiKeyPayload>) =>
    unwrap<ApiKey>(api.patch(`/api-keys/${id}`, payload)),

  setEnabled: (id: number, enabled: boolean) =>
    unwrap<ApiKey>(api.patch(`/api-keys/${id}/status`, { enabled })),

  rotate: (id: number) =>
    unwrap<IssuedApiKey>(api.post(`/api-keys/${id}/rotate`)),

  /** Kills the credential but keeps the key listed, with its reason. */
  revoke: (id: number, reason?: string) =>
    unwrap<ApiKey>(api.post(`/api-keys/${id}/revoke`, { reason })),

  /** Removes it from the list. Soft on the server: the row survives for
   * the usage history, and it is revoked on the way out. */
  remove: (id: number, reason?: string) =>
    unwrap<ApiKey>(api.delete(`/api-keys/${id}`, { data: { reason } })),
};
