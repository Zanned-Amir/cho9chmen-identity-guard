import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notificationsApi } from "./api";

const FEED_KEY = ["notifications", "feed"];
const UNREAD_COUNT_KEY = ["notifications", "unread-count"];

// No SSE/live wiring yet (NotificationController.stream exists but isn't
// consumed here) — short polling keeps the bell/badge reasonably fresh
// without adding an EventSource connection in this pass.
const POLL_INTERVAL_MS = 30_000;

export function useNotificationsFeed(limit = 10) {
  return useInfiniteQuery({
    queryKey: [...FEED_KEY, "infinite", limit],
    queryFn: ({ pageParam }) => notificationsApi.getFeed({ limit, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.currentPage < lastPage.meta.totalPages
        ? lastPage.meta.currentPage + 1
        : undefined,
    refetchInterval: POLL_INTERVAL_MS,
  });
}

export function useUnreadNotificationsCount() {
  return useQuery({
    queryKey: UNREAD_COUNT_KEY,
    queryFn: () => notificationsApi.getUnreadCount(),
    refetchInterval: POLL_INTERVAL_MS,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => notificationsApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FEED_KEY });
      queryClient.invalidateQueries({ queryKey: UNREAD_COUNT_KEY });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FEED_KEY });
      queryClient.invalidateQueries({ queryKey: UNREAD_COUNT_KEY });
    },
  });
}
