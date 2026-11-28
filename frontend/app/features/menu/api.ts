import { api } from "@/lib/axios";

interface Envelope<T> {
  data: T;
  server_meta: { success: boolean; statusCode: number; timestamp: string };
}

const unwrap = <T>(promise: Promise<{ data: Envelope<T> }>) =>
  promise.then((response) => response.data.data);

// Matches backend MENU_LINK_TYPE (content/menu/types/menu-item.types.ts).
export type MenuLinkType = "none" | "internal" | "external";

// Matches backend MENU_ITEM_LOCATION — only meaningful on a root item
// (parent_id === null); a child rides along with its root's placement.
export type MenuItemLocation = "header" | "footer";

export interface MenuItemNode {
  id: number;
  label: string;
  link_type: MenuLinkType;
  url: string | null;
  parent_id: number | null;
  is_active: boolean;
  // Seeded/default menu item (Boutique, Blog, Promotions, Contact) —
  // undeletable, same pattern as Role.is_system. Still editable
  // (label/url/order/location); never sent in create/update payloads.
  is_system: boolean;
  location: MenuItemLocation;
  children: MenuItemNode[];
}

export interface MenuItemPayload {
  label: string;
  link_type?: MenuLinkType;
  url?: string | null;
  parent_id?: number | null;
  sort_order?: number;
  is_active?: boolean;
  location?: MenuItemLocation;
}

// Public tree shape (menu-items/public/tree) is intentionally thinner than
// MenuItemNode — no id/is_active/is_system/location, just what the
// storefront needs to render a link.
export interface PublicMenuTreeItem {
  label: string;
  link_type: MenuLinkType;
  url: string | null;
  children: PublicMenuTreeItem[];
}

export const menuApi = {
  tree: () => unwrap<MenuItemNode[]>(api.get("/menu-items/tree")),

  get: (id: number) => unwrap<MenuItemNode>(api.get(`/menu-items/${id}`)),

  create: (payload: MenuItemPayload) =>
    unwrap<MenuItemNode>(api.post("/menu-items", payload)),

  update: (id: number, payload: Partial<MenuItemPayload>) =>
    unwrap<MenuItemNode>(api.patch(`/menu-items/${id}`, payload)),

  remove: (id: number) => unwrap<void>(api.delete(`/menu-items/${id}`)),

  reorder: (items: { id: number; parent_id: number | null; sort_order: number }[]) =>
    unwrap<{ success: boolean; updated_count: number }>(
      api.patch("/menu-items/reorder", { items }),
    ),

  // Storefront-facing — no auth required, scoped to one placement at a
  // time so Header.tsx/Footer.tsx each fetch only what they render.
  publicTree: (location: MenuItemLocation) =>
    unwrap<PublicMenuTreeItem[]>(
      api.get("/menu-items/public/tree", { params: { location } }),
    ),
};
