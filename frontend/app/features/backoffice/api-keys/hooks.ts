import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  apiKeysApi,
  type CreateApiKeyPayload,
  type ListParams,
} from "./api";

const KEYS_QUERY = ["api-keys"] as const;

/** Returns the whole paginated envelope, not just the rows — the page
 * needs `meta` to render its pager. Mutations invalidate on the KEYS_QUERY
 * prefix, so any page currently open refetches. */
export function useApiKeys(params: ListParams = {}) {
  return useQuery({
    queryKey: [...KEYS_QUERY, params],
    queryFn: () => apiKeysApi.list(params),
    placeholderData: (previous) => previous,
  });
}

/**
 * The grantable capabilities, read from the server rather than hardcoded
 * here — the backend derives them from the decorators on the real
 * controllers, so a new external endpoint shows up in this matrix without
 * a frontend change.
 *
 * Long-lived: capabilities only move when the API is redeployed.
 */
export function useApiKeyCapabilities() {
  return useQuery({
    queryKey: ["api-keys", "capabilities"],
    queryFn: () => apiKeysApi.capabilities(),
    staleTime: 10 * 60 * 1000,
  });
}

export function useApiKey(id: number | null) {
  return useQuery({
    queryKey: [...KEYS_QUERY, "detail", id],
    queryFn: () => apiKeysApi.get(id as number),
    enabled: id != null,
  });
}

export function useApiKeyUsage(id: number | null) {
  return useQuery({
    queryKey: ["api-keys", "usage", id],
    queryFn: () => apiKeysApi.usage(id as number),
    enabled: id != null,
  });
}

export function useCreateApiKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateApiKeyPayload) => apiKeysApi.create(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS_QUERY }),
  });
}

export function useUpdateApiKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: Partial<CreateApiKeyPayload>;
    }) => apiKeysApi.update(id, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS_QUERY }),
  });
}

export function useSetApiKeyEnabled() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, enabled }: { id: number; enabled: boolean }) =>
      apiKeysApi.setEnabled(id, enabled),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS_QUERY }),
  });
}

export function useRotateApiKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiKeysApi.rotate(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS_QUERY }),
  });
}

export function useDeleteApiKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason?: string }) =>
      apiKeysApi.remove(id, reason),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS_QUERY }),
  });
}

export function useRevokeApiKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason?: string }) =>
      apiKeysApi.revoke(id, reason),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS_QUERY }),
  });
}
