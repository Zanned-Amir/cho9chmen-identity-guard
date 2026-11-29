import { api } from "@/lib/axios";

interface Envelope<T> {
  data: T;
}

const unwrap = <T>(promise: Promise<{ data: Envelope<T> }>) =>
  promise.then((response) => response.data.data);

export interface Page<T> {
  data: T[];
  meta: { itemsPerPage: number; totalItems: number; currentPage: number; totalPages: number };
}

export interface ProtectedBrand {
  id: number;
  name: string;
  slug: string;
  keywords: string[];
  official_domains: string[];
  category: string | null;
  logo_url: string | null;
  verified: boolean;
  is_demo: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProtectedBrandPayload {
  name: string;
  keywords: string[];
  official_domains: string[];
  category?: string;
  logo_url?: string;
  verified?: boolean;
  is_demo?: boolean;
  is_active?: boolean;
}

export interface GuardPolicy {
  id: number;
  block_threshold: number;
  warn_threshold: number;
  ai_enabled: boolean;
  ai_model: "claude-opus-5-5" | "claude-haiku-5-5";
  allow_override: boolean;
  updated_at: string;
}

export type GuardPolicyPayload = Partial<
  Pick<GuardPolicy, "block_threshold" | "warn_threshold" | "ai_enabled" | "ai_model" | "allow_override">
>;

export interface GuardStats {
  days: number;
  totals: {
    checks: number;
    warnings: number;
    blocks: number;
    ai_calls: number;
    /** "Continue anyway" taps (a count only). */
    overrides: number;
    average_latency_ms: number;
  };
  per_day: { day: string; checks: number; warnings: number; blocks: number; ai_calls: number }[];
  top_imitated_brands: { brand: string; count: number }[];
}

export interface OrganizationGuardSettings {
  id: number;
  organization_id: number;
  login_domains: string[];
  keywords: string[];
  mode: "block" | "warn";
  allow_override: boolean;
  default_language: "fr" | "en" | "ar" | "aeb";
  enrollment_code: string;
  /** The company's own Anthropic key: only a hint is ever returned, never the key. */
  ai_api_key_hint: string | null;
  ai_model: GuardAiModel | null;
  ai_key_status: "connected" | "rejected" | null;
  ai_key_checked_at: string | null;
  /** Company rule: no credentials on these sites for its staff. */
  blocked_domains: string[];
  /** Company rule: never interrupted for its staff. */
  trusted_domains: string[];
  /** Login domains our team has checked; only these join the shared registry. */
  approved_login_domains: string[];
  /** Security team mailbox for "a page is imitating your company" alerts. */
  alert_email: string | null;
  /** Slack / Teams webhook: only a hint is ever returned. */
  alert_webhook_hint: string | null;
  updated_at: string;
}

export type GuardAiModel = "claude-haiku-5-5" | "claude-opus-5-5";

export type OrganizationGuardSettingsPayload = Partial<
  Pick<OrganizationGuardSettings, "login_domains" | "keywords" | "blocked_domains" | "trusted_domains" | "mode" | "allow_override" | "default_language" | "alert_email">
>;

/** "Cho9chmen got this wrong" reports, aggregated per domain (no URL, no user). */
export interface GuardFeedback {
  id: number;
  domain: string;
  choice: "legitimate" | "should_block";
  verdict_action: "allow" | "warn" | "block";
  count: number;
  last_reported_at: string;
}

/** A reported page our team confirmed as fake: the guard blocks it (never published). */
export interface ConfirmedFakeDomain {
  id: number;
  domain: string;
  imitated_brand: string | null;
  report_count: number;
  created_at: string;
}

export interface FeedbackListParams {
  page?: number;
  limit?: number;
  search?: string;
  choice?: GuardFeedback["choice"] | "";
}

/** A fake domain imitating the company (address + counts, never who opened it). */
export interface CompanyImitation {
  fake_domain: string;
  imitated_domain: string;
  detections: number;
  first_seen_at: string;
  last_seen_at: string;
  alerted: boolean;
}

/** Month-by-month counts (no URL, no user) for the monthly report. */
export interface GuardMonthlyReport {
  months: number;
  series: {
    month: string;
    checks: number;
    warnings: number;
    blocks: number;
    ai_calls: number;
    overrides: number;
    companies: number;
    active_days: number;
    average_latency_ms: number;
    top_imitated_brands: { brand: string; count: number }[];
  }[];
}

/** One member's page in the company console: profile, code, browsers. Never browsing. */
export interface MemberDetail {
  user_id: number;
  email: string;
  full_name: string | null;
  status: string;
  role: { name: string | null; label: string | null };
  joined_at: string | null;
  code: string | null;
  max_devices: number | null;
  rotated_at: string | null;
  next_rotation_at: string | null;
  devices: { id: number; label: string | null; user_agent: string | null; connected_at: string; last_seen_at: string | null; revoked_at: string | null }[];
}

/** A member's personal enrollment code and the browsers connected with it (no browsing data). */
export interface MemberCode {
  user_id: number;
  email: string;
  full_name: string | null;
  code: string;
  max_devices: number;
  rotated_at: string;
  next_rotation_at: string;
  devices: { id: number; label: string | null; user_agent: string | null; connected_at: string; last_seen_at: string | null }[];
}

/** Backoffice view of a company using the guard (no employee data). */
export interface OrganizationGuardSummary {
  id: number;
  organization_id: number;
  organization: { id: number; name: string; slug: string } | null;
  login_domains: string[];
  approved_login_domains: string[];
  keywords: string[];
  mode: "block" | "warn";
  allow_override: boolean;
  default_language: string;
  ai_key_status: "connected" | "rejected" | null;
  alert_email: string | null;
  alert_webhook_hint: string | null;
  updated_at: string;
}

export interface BrandListParams {
  page?: number;
  limit?: number;
  search?: string;
}

export const shieldAdminApi = {
  listBrands: ({ page = 1, limit = 25, search }: BrandListParams = {}) =>
    unwrap<Page<ProtectedBrand>>(
      api.get("/security/shield/admin/brands", { params: { page, limit, ...(search ? { search } : {}) } }),
    ),
  getBrand: (id: number) => unwrap<ProtectedBrand>(api.get(`/security/shield/admin/brands/${id}`)),
  createBrand: (payload: ProtectedBrandPayload) =>
    unwrap<ProtectedBrand>(api.post("/security/shield/admin/brands", payload)),
  updateBrand: (id: number, payload: Partial<ProtectedBrandPayload>) =>
    unwrap<ProtectedBrand>(api.patch(`/security/shield/admin/brands/${id}`, payload)),
  deleteBrand: (id: number) => unwrap<{ id: number }>(api.delete(`/security/shield/admin/brands/${id}`)),

  getPolicy: () => unwrap<GuardPolicy>(api.get("/security/shield/admin/policy")),
  updatePolicy: (payload: GuardPolicyPayload) =>
    unwrap<GuardPolicy>(api.patch("/security/shield/admin/policy", payload)),

  listFeedback: ({ page = 1, limit = 25, search, choice }: FeedbackListParams = {}) =>
    unwrap<Page<GuardFeedback>>(
      api.get("/security/shield/admin/feedback", {
        params: {
          page,
          limit,
          ...(search ? { search } : {}),
          ...(choice ? { "filter.choice": `$eq:${choice}` } : {}),
        },
      }),
    ),
  confirmFeedback: (id: number, imitated_brand?: string) =>
    unwrap<ConfirmedFakeDomain>(
      api.post(`/security/shield/admin/feedback/${id}/confirm`, imitated_brand ? { imitated_brand } : {}),
    ),
  listConfirmedFakes: ({ page = 1, limit = 25, search }: BrandListParams = {}) =>
    unwrap<Page<ConfirmedFakeDomain>>(
      api.get("/security/shield/admin/confirmed-fakes", { params: { page, limit, ...(search ? { search } : {}) } }),
    ),
  unblockConfirmedFake: (id: number) =>
    unwrap<{ id: number }>(api.delete(`/security/shield/admin/confirmed-fakes/${id}`)),
  reviewFeedback: (id: number) => unwrap<{ id: number }>(api.delete(`/security/shield/admin/feedback/${id}`)),

  listOrganizations: ({ page = 1, limit = 25, search }: BrandListParams = {}) =>
    unwrap<Page<OrganizationGuardSummary>>(
      api.get("/security/shield/admin/organizations", {
        params: { page, limit, ...(search ? { search } : {}) },
      }),
    ),
  approveOrganizationDomains: (id: number, approved_login_domains: string[]) =>
    unwrap<OrganizationGuardSummary>(
      api.put(`/security/shield/admin/organizations/${id}/approved-domains`, { approved_login_domains }),
    ),

  getMonthlyReport: (months: number) =>
    unwrap<GuardMonthlyReport>(api.get("/security/shield/admin/reports/monthly", { params: { months } })),
  getStats: (days: number) =>
    unwrap<GuardStats>(api.get("/security/shield/admin/stats", { params: { days } })),
};

/** Enterprise console: every call carries the selected organization (x-organization-id). */
export const shieldOrgApi = {
  getSettings: (orgId: number) =>
    unwrap<OrganizationGuardSettings>(
      api.get("/security/shield/organization/settings", { headers: { "x-organization-id": orgId } }),
    ),
  updateSettings: (orgId: number, payload: OrganizationGuardSettingsPayload) =>
    unwrap<OrganizationGuardSettings>(
      api.patch("/security/shield/organization/settings", payload, { headers: { "x-organization-id": orgId } }),
    ),
  regenerateEnrollmentCode: (orgId: number) =>
    unwrap<OrganizationGuardSettings>(
      api.post("/security/shield/organization/enrollment-code", null, { headers: { "x-organization-id": orgId } }),
    ),
  connectAiKey: (orgId: number, payload: { api_key: string; ai_model: GuardAiModel }) =>
    unwrap<OrganizationGuardSettings>(
      api.put("/security/shield/organization/ai-key", payload, { headers: { "x-organization-id": orgId } }),
    ),
  disconnectAiKey: (orgId: number) =>
    unwrap<OrganizationGuardSettings>(
      api.delete("/security/shield/organization/ai-key", { headers: { "x-organization-id": orgId } }),
    ),
  connectAlertWebhook: (orgId: number, url: string) =>
    unwrap<{ alert_webhook_hint: string | null }>(
      api.put("/security/shield/organization/alert-webhook", { url }, { headers: { "x-organization-id": orgId } }),
    ),
  disconnectAlertWebhook: (orgId: number) =>
    unwrap<{ alert_webhook_hint: string | null }>(
      api.delete("/security/shield/organization/alert-webhook", { headers: { "x-organization-id": orgId } }),
    ),
  countPushDevices: (orgId: number) =>
    unwrap<{ devices: number }>(
      api.get("/security/shield/organization/push", { headers: { "x-organization-id": orgId } }),
    ),
  sendTestPush: (orgId: number) =>
    unwrap<{ sent: number; devices: number }>(
      api.post("/security/shield/organization/push/test", null, { headers: { "x-organization-id": orgId } }),
    ),
  getMonthlyReport: (orgId: number, months: number) =>
    unwrap<GuardMonthlyReport>(
      api.get("/security/shield/organization/reports/monthly", { params: { months }, headers: { "x-organization-id": orgId } }),
    ),
  getMemberDetail: (orgId: number, userId: number) =>
    unwrap<MemberDetail>(api.get(`/security/shield/organization/member-codes/${userId}`, { headers: { "x-organization-id": orgId } })),
  listMemberCodes: (orgId: number) =>
    unwrap<MemberCode[]>(api.get("/security/shield/organization/member-codes", { headers: { "x-organization-id": orgId } })),
  updateMemberMaxDevices: (orgId: number, userId: number, max_devices: number) =>
    unwrap<{ user_id: number; max_devices: number }>(
      api.patch(`/security/shield/organization/member-codes/${userId}`, { max_devices }, { headers: { "x-organization-id": orgId } }),
    ),
  rotateMemberCode: (orgId: number, userId: number) =>
    unwrap<{ code: string }>(
      api.post(`/security/shield/organization/member-codes/${userId}/rotate`, null, { headers: { "x-organization-id": orgId } }),
    ),
  revokeGuardDevice: (orgId: number, deviceId: number) =>
    unwrap<{ id: number }>(api.delete(`/security/shield/organization/devices/${deviceId}`, { headers: { "x-organization-id": orgId } })),
  listImitations: (orgId: number) =>
    unwrap<CompanyImitation[]>(
      api.get("/security/shield/organization/imitations", { headers: { "x-organization-id": orgId } }),
    ),
  sendTestAlert: (orgId: number) =>
    unwrap<{ email: boolean; webhook: boolean }>(
      api.post("/security/shield/organization/alerts/test", null, { headers: { "x-organization-id": orgId } }),
    ),
  getStats: (orgId: number, days: number) =>
    unwrap<GuardStats>(
      api.get("/security/shield/organization/stats", {
        params: { days },
        headers: { "x-organization-id": orgId },
      }),
    ),
};

// ---------------------------------------------------------------- company requests

export type CompanyRequestStatus = "pending" | "created" | "rejected";

export interface CompanyRequest {
  id: number;
  created_at: string;
  company_name: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  employees: number | null;
  login_domain: string | null;
  message: string | null;
  status: CompanyRequestStatus;
  organization_id: number | null;
  review_note: string | null;
}

export interface CompanyRequestInput {
  company_name: string;
  contact_name: string;
  contact_email: string;
  contact_phone?: string;
  employees?: number;
  login_domain?: string;
  message?: string;
  website?: string;
}

export interface CompanyRequestListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: CompanyRequestStatus | "";
}

/** Public form: no account needed. */
export const sendCompanyRequest = (input: CompanyRequestInput) =>
  unwrap<{ received: boolean }>(api.post("/security/shield/company-requests", input));

export const companyRequestsAdminApi = {
  list: ({ page = 1, limit = 25, search, status }: CompanyRequestListParams = {}) =>
    unwrap<Page<CompanyRequest>>(
      api.get("/security/shield/admin/company-requests", {
        params: { page, limit, ...(search ? { search } : {}), ...(status ? { "filter.status": `$eq:${status}` } : {}) },
      }),
    ),
  approve: (id: number, company_name?: string) =>
    unwrap<{ organization_id: number; new_account: boolean }>(
      api.post(`/security/shield/admin/company-requests/${id}/approve`, company_name ? { company_name } : {}),
    ),
  /** Backoffice only: companies are never created from the company console. */
  createCompany: (input: Omit<CompanyRequestInput, "employees" | "message" | "website">) =>
    unwrap<{ organization_id: number; new_account: boolean }>(api.post("/security/shield/admin/companies", input)),
  reject: (id: number, review_note: string) =>
    unwrap<CompanyRequest>(api.post(`/security/shield/admin/company-requests/${id}/reject`, { review_note })),
};
