import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  type BrandListParams,
  type FeedbackListParams,
  type GuardAiModel,
  type GuardPolicyPayload,
  type OrganizationGuardSettings,
  type OrganizationGuardSettingsPayload,
  type ProtectedBrandPayload,
  shieldAdminApi,
  shieldOrgApi,
  companyRequestsAdminApi,
  sendCompanyRequest,
  type CompanyRequestInput,
  type CompanyRequestListParams,
} from "./api";

const BRANDS = ["shield", "brands"] as const;
const FEEDBACK = ["shield", "feedback"] as const;
const POLICY = ["shield", "policy"] as const;
const STATS = ["shield", "stats"] as const;
const ORG = ["shield", "org"] as const;
const COMPANIES = ["shield", "companies"] as const;
const CONFIRMED = ["shield", "confirmed-fakes"] as const;

// ─── Platform backoffice ────────────────────────────────────────────────────

export function useProtectedBrands(params: BrandListParams) {
  return useQuery({
    queryKey: [...BRANDS, params],
    queryFn: () => shieldAdminApi.listBrands(params),
    placeholderData: (previous) => previous,
  });
}

export function useProtectedBrand(id: number | null) {
  return useQuery({
    queryKey: [...BRANDS, "detail", id],
    queryFn: () => shieldAdminApi.getBrand(id as number),
    enabled: id != null,
  });
}

export function useCreateProtectedBrand() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ProtectedBrandPayload) => shieldAdminApi.createBrand(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BRANDS }),
  });
}

export function useUpdateProtectedBrand() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<ProtectedBrandPayload> }) =>
      shieldAdminApi.updateBrand(id, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BRANDS }),
  });
}

export function useDeleteProtectedBrand() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => shieldAdminApi.deleteBrand(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BRANDS }),
  });
}

export function useGuardPolicy() {
  return useQuery({ queryKey: POLICY, queryFn: shieldAdminApi.getPolicy });
}

export function useUpdateGuardPolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: GuardPolicyPayload) => shieldAdminApi.updatePolicy(payload),
    onSuccess: (policy) => queryClient.setQueryData(POLICY, policy),
  });
}

export function useGuardMonthlyReport(months: number) {
  return useQuery({
    queryKey: [...STATS, "monthly", months],
    queryFn: () => shieldAdminApi.getMonthlyReport(months),
    placeholderData: (previous) => previous,
  });
}

export function useOrganizationMonthlyReport(orgId: number | null, months: number) {
  return useQuery({
    queryKey: [...ORG, orgId, "monthly", months],
    queryFn: () => shieldOrgApi.getMonthlyReport(orgId as number, months),
    enabled: orgId != null,
    placeholderData: (previous) => previous,
  });
}

export function useMemberDetail(orgId: number | null, userId: number) {
  return useQuery({
    queryKey: [...ORG, orgId, "member-codes", userId],
    queryFn: () => shieldOrgApi.getMemberDetail(orgId as number, userId),
    enabled: orgId != null && Number.isFinite(userId),
  });
}

export function useGuardStats(days: number) {
  return useQuery({
    queryKey: [...STATS, days],
    queryFn: () => shieldAdminApi.getStats(days),
    placeholderData: (previous) => previous,
    refetchInterval: 30_000,
  });
}

export function useOrganizationGuardSummaries(params: BrandListParams) {
  return useQuery({
    queryKey: [...COMPANIES, params],
    queryFn: () => shieldAdminApi.listOrganizations(params),
    placeholderData: (previous) => previous,
  });
}

export function useApproveOrganizationDomains() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, domains }: { id: number; domains: string[] }) =>
      shieldAdminApi.approveOrganizationDomains(id, domains),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: COMPANIES }),
  });
}

// ─── Enterprise console ─────────────────────────────────────────────────────

export function useOrganizationGuardSettings(orgId: number | null) {
  return useQuery({
    queryKey: [...ORG, orgId, "settings"],
    queryFn: () => shieldOrgApi.getSettings(orgId as number),
    enabled: orgId != null,
  });
}

export function useUpdateOrganizationGuardSettings(orgId: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: OrganizationGuardSettingsPayload) =>
      shieldOrgApi.updateSettings(orgId as number, payload),
    onSuccess: (settings) => queryClient.setQueryData([...ORG, orgId, "settings"], settings),
  });
}

export function useRegenerateEnrollmentCode(orgId: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => shieldOrgApi.regenerateEnrollmentCode(orgId as number),
    onSuccess: (settings) => queryClient.setQueryData([...ORG, orgId, "settings"], settings),
  });
}

export function useConnectOrganizationAiKey(orgId: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { api_key: string; ai_model: GuardAiModel }) =>
      shieldOrgApi.connectAiKey(orgId as number, payload),
    onSuccess: (settings) => queryClient.setQueryData([...ORG, orgId, "settings"], settings),
  });
}

export function useDisconnectOrganizationAiKey(orgId: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => shieldOrgApi.disconnectAiKey(orgId as number),
    onSuccess: (settings) => queryClient.setQueryData([...ORG, orgId, "settings"], settings),
  });
}

/** Webhook calls return only the hint: patch it into the cached settings. */
function useAlertWebhookMutation<T>(orgId: number | null, call: (orgId: number, input: T) => Promise<{ alert_webhook_hint: string | null }>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: T) => call(orgId as number, input),
    onSuccess: ({ alert_webhook_hint }) =>
      queryClient.setQueryData<OrganizationGuardSettings>([...ORG, orgId, "settings"], (settings) =>
        settings ? { ...settings, alert_webhook_hint } : settings,
      ),
  });
}

export const useConnectOrganizationAlertWebhook = (orgId: number | null) =>
  useAlertWebhookMutation<string>(orgId, (id, url) => shieldOrgApi.connectAlertWebhook(id, url));

export const useDisconnectOrganizationAlertWebhook = (orgId: number | null) =>
  useAlertWebhookMutation<void>(orgId, (id) => shieldOrgApi.disconnectAlertWebhook(id));

export function useOrganizationPushDevices(orgId: number | null) {
  return useQuery({
    queryKey: ["shield", "org-push", orgId],
    queryFn: () => shieldOrgApi.countPushDevices(orgId as number),
    enabled: orgId != null,
  });
}

export function useSendTestCompanyPush(orgId: number | null) {
  return useMutation({ mutationFn: () => shieldOrgApi.sendTestPush(orgId as number) });
}

export function useSendTestCompanyAlert(orgId: number | null) {
  return useMutation({ mutationFn: () => shieldOrgApi.sendTestAlert(orgId as number) });
}

const memberCodesKey = (orgId: number | null) => [...ORG, orgId, "member-codes"];

export function useMemberCodes(orgId: number | null) {
  return useQuery({
    queryKey: memberCodesKey(orgId),
    queryFn: () => shieldOrgApi.listMemberCodes(orgId as number),
    enabled: orgId != null,
  });
}

export function useMemberCodeActions(orgId: number | null) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: memberCodesKey(orgId) });
  return {
    updateMax: useMutation({
      mutationFn: ({ userId, max }: { userId: number; max: number }) =>
        shieldOrgApi.updateMemberMaxDevices(orgId as number, userId, max),
      onSuccess: refresh,
    }),
    rotate: useMutation({
      mutationFn: (userId: number) => shieldOrgApi.rotateMemberCode(orgId as number, userId),
      onSuccess: refresh,
    }),
    revoke: useMutation({
      mutationFn: (deviceId: number) => shieldOrgApi.revokeGuardDevice(orgId as number, deviceId),
      onSuccess: refresh,
    }),
  };
}

export function useCompanyImitations(orgId: number | null) {
  return useQuery({
    queryKey: [...ORG, orgId, "imitations"],
    queryFn: () => shieldOrgApi.listImitations(orgId as number),
    enabled: orgId != null,
    refetchInterval: 30_000,
  });
}

export function useOrganizationGuardStats(orgId: number | null, days: number) {
  return useQuery({
    queryKey: [...ORG, orgId, "stats", days],
    queryFn: () => shieldOrgApi.getStats(orgId as number, days),
    enabled: orgId != null,
    placeholderData: (previous) => previous,
    refetchInterval: 30_000,
  });
}

export function useGuardFeedback(params: FeedbackListParams) {
  return useQuery({
    queryKey: [...FEEDBACK, params],
    queryFn: () => shieldAdminApi.listFeedback(params),
    placeholderData: (previous) => previous,
  });
}

export function useConfirmedFakeDomains(params: BrandListParams) {
  return useQuery({
    queryKey: [...CONFIRMED, params],
    queryFn: () => shieldAdminApi.listConfirmedFakes(params),
    placeholderData: (previous) => previous,
  });
}

export function useConfirmGuardFeedback() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, brand }: { id: number; brand?: string }) => shieldAdminApi.confirmFeedback(id, brand),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: FEEDBACK });
      void queryClient.invalidateQueries({ queryKey: CONFIRMED });
    },
  });
}

export function useUnblockConfirmedFake() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => shieldAdminApi.unblockConfirmedFake(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CONFIRMED }),
  });
}

export function useReviewGuardFeedback() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => shieldAdminApi.reviewFeedback(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FEEDBACK }),
  });
}

const COMPANY_REQUESTS = ["shield", "company-requests"] as const;

export function useCompanyRequests(params: CompanyRequestListParams) {
  return useQuery({
    queryKey: [...COMPANY_REQUESTS, params],
    queryFn: () => companyRequestsAdminApi.list(params),
    placeholderData: (previous) => previous,
  });
}

export function useApproveCompanyRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, company_name }: { id: number; company_name?: string }) =>
      companyRequestsAdminApi.approve(id, company_name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shield"] }),
  });
}

export function useRejectCompanyRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, review_note }: { id: number; review_note: string }) => companyRequestsAdminApi.reject(id, review_note),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: COMPANY_REQUESTS }),
  });
}

export function useSendCompanyRequest() {
  return useMutation({ mutationFn: (input: CompanyRequestInput) => sendCompanyRequest(input) });
}

export function useCreateCompanyFromBackoffice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Omit<CompanyRequestInput, "employees" | "message" | "website">) =>
      companyRequestsAdminApi.createCompany(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shield"] }),
  });
}
