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
