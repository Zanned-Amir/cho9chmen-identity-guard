import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orgApi } from "./api";

export function useMyOrganizations() {
  return useQuery({ queryKey: ["org", "mine"], queryFn: orgApi.listMyOrganizations });
}

export function useOrganizationMembers(orgId: number | null) {
  return useQuery({
    queryKey: ["org", orgId, "members"],
    queryFn: () => orgApi.listMembers(orgId as number),
    enabled: orgId != null,
  });
}

export function useInviteOrganizationMember(orgId: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (email: string) => orgApi.inviteMember(orgId as number, email),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["org", orgId, "members"] }),
  });
}

export function useSendEnrollmentCode(orgId: number | null) {
  return useMutation({ mutationFn: (userId?: number) => orgApi.sendEnrollmentCode(orgId as number, userId) });
}

export function useSetMemberStatus(orgId: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, status }: { userId: number; status: "active" | "suspended" }) =>
      orgApi.setMemberStatus(orgId as number, userId, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["org", orgId, "members"] }),
  });
}

export function useRemoveMember(orgId: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: number) => orgApi.removeMember(orgId as number, userId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["org", orgId, "members"] }),
  });
}
