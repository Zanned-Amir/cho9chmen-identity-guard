import { API_URL, useSession } from './session';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type Options = { method?: string; body?: unknown; organizationId?: number; auth?: boolean };

async function rawRequest(path: string, { method = 'GET', body, organizationId, auth = true }: Options, token?: string | null) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (auth && token) headers.authorization = `Bearer ${token}`;
  if (organizationId != null) headers['x-organization-id'] = String(organizationId);
  return fetch(`${API_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

async function refreshTokens(): Promise<boolean> {
  const { refreshToken, setTokens } = useSession.getState();
  if (!refreshToken) return false;
  const res = await fetch(`${API_URL}/auth/h/refresh`, { method: 'POST', headers: { 'x-refresh-token': refreshToken } });
  if (!res.ok) return false;
  const json = await res.json().catch(() => ({}));
  const data = json.data ?? json;
  if (!data.access_token) return false;
  await setTokens(data.access_token, data.refresh_token);
  return true;
}

/** JSON request to the API ({ data } envelope unwrapped). One refresh on 401, then sign out. */
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  let res = await rawRequest(path, options, useSession.getState().accessToken);
  if (res.status === 401 && options.auth !== false) {
    if (await refreshTokens()) {
      res = await rawRequest(path, options, useSession.getState().accessToken);
    }
    if (res.status === 401) {
      await useSession.getState().signOut();
      throw new ApiError(401, 'Session expirée');
    }
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = Array.isArray(json.message) ? json.message[0] : json.message;
    throw new ApiError(res.status, message ?? `Erreur ${res.status}`);
  }
  return (json.data ?? json) as T;
}

export interface LoginAnswer {
  access_token: string;
  refresh_token: string;
  m2fa_required?: boolean;
}

export const login = (email: string, password: string) =>
  api<LoginAnswer>('/auth/h/login', { method: 'POST', body: { email, password, login_scope: 'customer' }, auth: false });

export const logout = () => api<unknown>('/auth/h/logout', { method: 'POST' }).catch(() => undefined);

export interface Membership {
  id: number;
  status: string;
  organization: { id: number; name: string };
  role?: { name: string; label?: string | null } | null;
}

export const listMyOrganizations = () =>
  api<{ data: Membership[] }>('/organizations/me?limit=50').then((page) => page.data.filter((m) => m.status === 'active'));

export interface GuardSettings {
  mode: 'block' | 'warn';
  login_domains: string[];
  /** Links a computer's Chrome extension to the company (Cho9chmen → Code entreprise). */
  enrollment_code: string;
}

export const getGuardSettings = (organizationId: number) =>
  api<GuardSettings>('/security/shield/organization/settings', { organizationId });

/** The member's own code: rotated every week, connects up to `max_devices` browsers. */
export interface MyMemberCode {
  code: string;
  max_devices: number;
  connected_devices: number;
  next_rotation_at: string;
}

export const getMyMemberCode = (organizationId: number) =>
  api<MyMemberCode>('/security/shield/organization/my-code', { organizationId });

export interface FeedNotification {
  id: number;
  type: string;
  data: Record<string, unknown> | null;
  is_read: boolean;
  created_at: string;
}

export const getNotificationFeed = () =>
  api<{ data: FeedNotification[] }>('/notifications/feed?limit=30').then((page) => page.data);

export const registerPushDevice = (token: string, deviceName: string) =>
  api<unknown>('/notifications/devices', { method: 'POST', body: { token, platform: 'android', device_name: deviceName } });

export const unregisterPushDevice = (token: string) =>
  api<unknown>('/notifications/devices', { method: 'DELETE', body: { token } }).catch(() => undefined);

export interface GuardStats {
  days: number;
  totals: { checks: number; warnings: number; blocks: number; overrides: number };
}

/** Company-wide counts (no user, no URL), same numbers as the console overview. */
export const getGuardStats = (organizationId: number, days = 7) =>
  api<GuardStats>(`/security/shield/organization/stats?days=${days}`, { organizationId });
