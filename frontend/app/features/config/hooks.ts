import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  configApi,
  type PublicStoreConfig,
  type UpdateMaintenanceConfigPayload,
  type UpdateNotificationsConfigPayload,
  type UpdatePaymentsConfigPayload,
  type UpdateSecurityConfigPayload,
  type UpdateStoreConfigPayload,
} from "./api";

const CONFIG_KEY = ["config", "store"];
const PUBLIC_CONFIG_KEY = ["config", "store", "public"];

/** Storefront-side store settings (delivery fee, free-shipping threshold,
 * accepted payment methods). Separate query key from useStoreConfig so an
 * admin editing settings in another tab doesn't collide with it — and so
 * this one stays usable while signed out, which useStoreConfig isn't.
 *
 * Long staleTime: these values change when an admin saves the settings
 * page, not while a visitor fills a cart. */
export function usePublicStoreConfig() {
  return useQuery({
    queryKey: PUBLIC_CONFIG_KEY,
    queryFn: configApi.getPublic,
    staleTime: 5 * 60 * 1000,
  });
}

export function useStoreConfig() {
  return useQuery({
    queryKey: CONFIG_KEY,
    queryFn: configApi.get,
  });
}

export function useUpdateStoreConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateStoreConfigPayload) => configApi.update(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(CONFIG_KEY, data);
    },
  });
}

export function useUpdateSecurityConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateSecurityConfigPayload) =>
      configApi.updateSecurity(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(CONFIG_KEY, data);
    },
  });
}

export function useUpdatePaymentsConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdatePaymentsConfigPayload) =>
      configApi.updatePayments(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(CONFIG_KEY, data);
    },
  });
}

export function useUpdateNotificationsConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateNotificationsConfigPayload) =>
      configApi.updateNotifications(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(CONFIG_KEY, data);
    },
  });
}

export function useUpdateMaintenanceConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateMaintenanceConfigPayload) =>
      configApi.updateMaintenance(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(CONFIG_KEY, data);

      // The backoffice banner and the storefront's own full-page takeover
      // both read PUBLIC_CONFIG_KEY (usePublicStoreConfig), which has its
      // own 5-minute staleTime — without this, toggling maintenance here
      // reports "saved" immediately but neither surface reflects it until
      // that staleness clears on its own (or someone hard-refreshes).
      // Merged, not replaced: PublicStoreConfig carries fields this
      // endpoint doesn't return (password policies, turnstile, shipping,
      // …), so overwriting the whole cache entry would silently drop them.
      // A merge is a no-op if PUBLIC_CONFIG_KEY hasn't been fetched into
      // the cache yet (setQueryData drops an `undefined` result rather
      // than writing it) — the invalidate below is what covers that case,
      // by forcing a real refetch instead of relying on the merge alone.
      queryClient.setQueryData(
        PUBLIC_CONFIG_KEY,
        (old: PublicStoreConfig | undefined) =>
          old && {
            ...old,
            is_under_maintenance: data.is_under_maintenance,
            maintenance_message: data.maintenance_message,
            maintenance_blocks_backoffice: data.maintenance_blocks_backoffice,
            checkout_disabled: data.checkout_disabled,
            checkout_disabled_message: data.checkout_disabled_message,
          },
      );
      queryClient.invalidateQueries({ queryKey: PUBLIC_CONFIG_KEY });
    },
  });
}

export function useStoreLogo() {
  return useQuery({
    queryKey: ["config", "logo"],
    queryFn: configApi.getLogo,
  });
}

export function useUploadStoreLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => configApi.uploadLogo(file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["config", "logo"] });
    },
  });
}

export function useDeleteStoreLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => configApi.deleteLogo(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["config", "logo"] });
    },
  });
}
