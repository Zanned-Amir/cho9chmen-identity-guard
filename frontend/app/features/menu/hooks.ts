import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { menuApi, type MenuItemLocation, type MenuItemPayload } from "./api";

const MENU_KEY = ["menu-items"];

export function useMenuTree() {
  return useQuery({
    queryKey: [...MENU_KEY, "tree"],
    queryFn: menuApi.tree,
  });
}

// Storefront-facing — same public/no-auth shape usePublicStorefrontConfig
// already uses. staleTime is generous: the header/footer nav isn't the
// kind of thing that needs to reflect an admin's edit within seconds, and
// this runs on every storefront page.
const MENU_PUBLIC_STALE_TIME = 5 * 60 * 1000;

export function usePublicMenuTree(location: MenuItemLocation) {
  return useQuery({
    queryKey: [...MENU_KEY, "public", location],
    queryFn: () => menuApi.publicTree(location),
    staleTime: MENU_PUBLIC_STALE_TIME,
  });
}

function invalidateMenu(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: MENU_KEY });
}

export function useCreateMenuItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: MenuItemPayload) => menuApi.create(payload),
    onSuccess: () => invalidateMenu(queryClient),
  });
}

export function useUpdateMenuItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<MenuItemPayload> }) =>
      menuApi.update(id, payload),
    onSuccess: () => invalidateMenu(queryClient),
  });
}

export function useDeleteMenuItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => menuApi.remove(id),
    onSuccess: () => invalidateMenu(queryClient),
  });
}

export function useReorderMenuItems() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (items: { id: number; parent_id: number | null; sort_order: number }[]) =>
      menuApi.reorder(items),
    onSuccess: () => invalidateMenu(queryClient),
  });
}
