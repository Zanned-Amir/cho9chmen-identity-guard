import { api } from "@/lib/axios";

interface Envelope<T> {
  data: T;
  server_meta: { success: boolean; statusCode: number; timestamp: string };
}

export interface PageMeta {
  itemsPerPage: number;
  totalItems: number;
  currentPage: number;
  totalPages: number;
}

export interface Page<T> {
  data: T[];
  meta: PageMeta;
}

const unwrap = <T>(promise: Promise<{ data: Envelope<T> }>) =>
  promise.then((response) => response.data.data);

// Mirrors backend NOTIFICATION_TEMPLATES_TYPES (notification.types.ts) —
// kept as a plain string here rather than re-declaring every literal, since
// the frontend only needs to pattern-match a handful of them (see
// format.ts) and must not crash on any type it doesn't yet recognize.
export type NotificationType = string;

export interface Notification {
  id: number;
  type: NotificationType;
  data: Record<string, unknown>;
  is_read: boolean;
  read_at: string | null;
  scopes: string[];
  created_at: string;
}

export const notificationsApi = {
  // NotificationController.getFeed — scoped server-side to the current
  // user's own NotificationRecipient rows, newest first.
  getFeed: (params?: { limit?: number; page?: number }) =>
    unwrap<Page<Notification>>(
      api.get("/notifications/feed", {
        params: { sortBy: "created_at:DESC", ...params },
      }),
    ),

  getUnreadCount: () => unwrap<number>(api.get("/notifications/unread-count")),

  markRead: (id: number) => unwrap<void>(api.patch(`/notifications/${id}/read`)),

  markAllRead: () => unwrap<void>(api.patch("/notifications/read-all")),
};
