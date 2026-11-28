import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  membersApi,
  rolesApi,
  sessionsApi,
  adminActivityLogApi,
  systemLogApi,
  type ListParams,
  type Page,
  type SystemLogListParams,
  type InviteBackofficeMemberPayload,
  type SuspendMemberPayload,
  type ResetMemberPasswordPayload,
  type UpdateMemberPayload,
  type RolePayload,
} from "./api";

// ─── Infinite-scroll helper ─────────────────────────────────────────────────
// Shared paging logic for the Team & Roles lists (Membres/Rôles/Sessions),
// which use scroll-triggered loading instead of page-number pagination —
// see DataTable's `pagination="infinite"` mode.

function nextPageParam<T>(lastPage: Page<T>) {
  return lastPage.meta.currentPage < lastPage.meta.totalPages
    ? lastPage.meta.currentPage + 1
    : undefined;
}

// ─── Members ────────────────────────────────────────────────────────────────

export function useMembers(params?: ListParams & { includeDeleted?: boolean }) {
  return useQuery({
    queryKey: ["team-role", "members", params],
    queryFn: () => membersApi.list(params),
  });
}

export function useMembersInfinite(params?: ListParams) {
  return useInfiniteQuery({
    queryKey: ["team-role", "members", "infinite", params],
    queryFn: ({ pageParam }) => membersApi.list({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });
}

export function useMember(id: number | null) {
  return useQuery({
    queryKey: ["team-role", "members", "detail", id],
    queryFn: () => membersApi.get(id as number),
    enabled: id !== null,
  });
}

export function useInviteMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: InviteBackofficeMemberPayload) =>
      membersApi.invite(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team-role", "members"] });
    },
  });
}

export function useRemoveMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => membersApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team-role", "members"] });
    },
  });
}

export function useRestoreMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => membersApi.restore(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["team-role", "members"] }),
  });
}

export function useHardDeleteMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => membersApi.hardDelete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["team-role", "members"] }),
  });
}

export function useBulkSoftDeleteMembers() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: number[]) => membersApi.bulkSoftDelete(ids),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["team-role", "members"] }),
  });
}

export function useBulkHardDeleteMembers() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: number[]) => membersApi.bulkHardDelete(ids),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["team-role", "members"] }),
  });
}

export function useBulkRestoreMembers() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: number[]) => membersApi.bulkRestore(ids),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["team-role", "members"] }),
  });
}

export function useSuspendMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: SuspendMemberPayload }) =>
      membersApi.suspend(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team-role", "members"] });
    },
  });
}

export function useUnsuspendMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => membersApi.unsuspend(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team-role", "members"] });
    },
  });
}

export function useUpdateMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateMemberPayload }) =>
      membersApi.update(id, payload),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["team-role", "members"] });
      queryClient.invalidateQueries({ queryKey: ["team-role", "members", "detail", id] });
    },
  });
}

export function useResetMemberPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: ResetMemberPasswordPayload }) =>
      membersApi.resetPassword(id, payload),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["team-role", "members"] });
      queryClient.invalidateQueries({ queryKey: ["team-role", "members", "detail", id] });
    },
  });
}

export function useAssignMemberRoles() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role_ids }: { id: number; role_ids: number[] }) =>
      membersApi.assignRoles(id, role_ids),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["team-role", "members"] });
      queryClient.invalidateQueries({ queryKey: ["team-role", "members", "detail", id] });
    },
  });
}

// ─── Roles ──────────────────────────────────────────────────────────────────

export function useRoles(params?: ListParams) {
  return useQuery({
    queryKey: ["team-role", "roles", params],
    queryFn: () => rolesApi.list(params),
  });
}

export function useRolesInfinite(params?: ListParams) {
  return useInfiniteQuery({
    queryKey: ["team-role", "roles", "infinite", params],
    queryFn: ({ pageParam }) => rolesApi.list({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });
}

export function useRole(id: number | null) {
  return useQuery({
    queryKey: ["team-role", "roles", id],
    queryFn: () => rolesApi.get(id as number),
    enabled: id !== null,
  });
}

export function useCreateRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: RolePayload) => rolesApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team-role", "roles"] });
    },
  });
}

export function useUpdateRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<RolePayload> }) =>
      rolesApi.update(id, payload),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["team-role", "roles"] });
      queryClient.invalidateQueries({ queryKey: ["team-role", "roles", id] });
    },
  });
}

export function useDeleteRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      replacement_role_id,
    }: {
      id: number;
      replacement_role_id?: number;
    }) => rolesApi.remove(id, replacement_role_id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team-role", "roles"] });
    },
  });
}

// ─── Sessions ───────────────────────────────────────────────────────────────

export function useSessions(params?: ListParams) {
  return useQuery({
    queryKey: ["team-role", "sessions", params],
    queryFn: () => sessionsApi.list(params),
  });
}

export function useSessionsInfinite(params?: ListParams) {
  return useInfiniteQuery({
    queryKey: ["team-role", "sessions", "infinite", params],
    queryFn: ({ pageParam }) => sessionsApi.list({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });
}

export function useSession(id: number | null) {
  return useQuery({
    queryKey: ["team-role", "sessions", "detail", id],
    queryFn: () => sessionsApi.get(id as number),
    enabled: id !== null,
  });
}

export function useSessionsByUser(user_id: number | null, params?: ListParams) {
  return useQuery({
    queryKey: ["team-role", "sessions", "user", user_id, params],
    queryFn: () => sessionsApi.listByUser(user_id as number, params),
    enabled: user_id !== null,
  });
}

export function useSessionsByUserInfinite(
  user_id: number | null,
  params?: ListParams,
) {
  return useInfiniteQuery({
    queryKey: ["team-role", "sessions", "user", "infinite", user_id, params],
    queryFn: ({ pageParam }) =>
      sessionsApi.listByUser(user_id as number, { ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: user_id !== null,
  });
}

export function useMySessions(params?: ListParams) {
  return useQuery({
    queryKey: ["team-role", "sessions", "mine", params],
    queryFn: () => sessionsApi.listMine(params),
  });
}

export function useRevokeMySession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => sessionsApi.revokeMine(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team-role", "sessions"] });
    },
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => sessionsApi.revoke(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team-role", "sessions"] });
    },
  });
}

export function useCurrentSession() {
  return useQuery({
    queryKey: ["team-role", "sessions", "current"],
    queryFn: () => sessionsApi.getCurrent(),
  });
}

export function useRevokeAllSessions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (include_current_session: boolean) =>
      sessionsApi.revokeAll(include_current_session),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team-role", "sessions"] });
    },
  });
}

export function useRevokeAllSessionsForUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      user_id,
      include_current_session,
    }: {
      user_id: number;
      include_current_session?: boolean;
    }) => sessionsApi.revokeAllForUser(user_id, include_current_session),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team-role", "sessions"] });
    },
  });
}

// ─── Journal d'activité ───────────────────────────────────────────────────────

export function useAdminActivityLog(
  params?: ListParams,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ["team-role", "activity-log", params],
    queryFn: () => adminActivityLogApi.list(params),
    enabled: options?.enabled,
  });
}

// ─── Logs système ────────────────────────────────────────────────────────────

export function useSystemLogs(params?: SystemLogListParams) {
  return useQuery({
    queryKey: ["team-role", "system-log", params],
    queryFn: () => systemLogApi.list(params),
  });
}

export function useSystemLogStats() {
  return useQuery({
    queryKey: ["team-role", "system-log", "stats"],
    queryFn: () => systemLogApi.stats(),
    refetchInterval: 60_000,
  });
}

/** Whether an address already belongs to an account (staff or customer, trash included). */
export function useEmailAvailability(email: string | null) {
  const normalized = email?.trim().toLowerCase() ?? "";
  const isLookupWorthy = /.+@.+\..+/.test(normalized);
  const query = useQuery({
    queryKey: ["users", "email-availability", normalized],
    queryFn: () => membersApi.checkEmailAvailability(normalized),
    enabled: isLookupWorthy,
  });
  return { ...query, account: query.data?.exists ? query.data : null };
}
