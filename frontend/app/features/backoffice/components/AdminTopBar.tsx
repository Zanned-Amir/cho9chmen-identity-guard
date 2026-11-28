import { useState } from "react";
import { ArrowLeft, LogOut, Menu } from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { CountBadge } from "@/components/ui/count-badge";
import { Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import * as Popover from "@radix-ui/react-popover";
import { ArrowDownIcon, InfoIcon, BellIcon } from "@/assets/svg";
import { useAuthStore } from "@/features/auth/store";
import { useAdminPageChrome } from "./AdminPageChrome";
import { useLogout, useLogoutAll } from "@/features/auth/hooks";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationsFeed,
  useUnreadNotificationsCount,
} from "@/features/backoffice/notifications/hooks";
import {
  formatNotificationStatus,
  formatNotificationTimestamp,
  formatNotification,
  resolveNotificationLink,
} from "@/features/backoffice/notifications/format";


import {
  NotificationPopover,
  type NotificationItemProps,
} from "./NotificationPopover";
import { ProfileMenu, type ProfileMenuItem } from "./ProfileMenu";

interface AdminTopbarProps {
  userName?: string;
  userAvatar?: string;
  onNotifications?: () => void;
  onSettings?: () => void;
  onUserMenu?: () => void;
  className?: string;
  /** Opens the navigation drawer. Present only below `lg`, where the
   * sidebar is not on screen; the hamburger renders when this is given. */
  onOpenMenu?: () => void;
}

export function AdminTopbar({
  userName,
  userAvatar,
  onNotifications,
  onSettings,
  onUserMenu,
  className,
  onOpenMenu,
}: AdminTopbarProps) {
  const navigate = useNavigate();
  const chrome = useAdminPageChrome();
  // Controlled so a row that navigates can close the popover on its way
  // out. Left open, it would hang over the page it just took you to.
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const me = useAuthStore((state) => state.me);
  const logout = useLogout();
  const logoutAll = useLogoutAll();

  // "Mon profil" always shows — every internal user has one, and its own
  // page (ProfileSettingsPage) carries no permission gate. "Paramètres"
  // only shows for a role that can actually open it (config:read) —
  // otherwise it was landing every role, marketing included, on a 403.
  const profileMenuItems: ProfileMenuItem[] = [
    { label: "Mon profil", to: "/backoffice/settings/profile" },
  ];


  const { data: unreadCount } = useUnreadNotificationsCount();
  const {
    data: feed,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useNotificationsFeed();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const notifications = feed?.pages.flatMap((page) => page.data) ?? [];
  // From the server count: unread rows may sit on a page not loaded yet.
  const hasUnread = (unreadCount ?? 0) > 0;
  const notificationItems: NotificationItemProps[] = notifications.map((notification) => {
    const to = resolveNotificationLink(notification);
    return {
      ...formatNotification(notification),
      timestamp: formatNotificationTimestamp(notification.created_at),
      status: formatNotificationStatus(notification),
      isRead: notification.is_read,
      // Reading a notification and acting on it are the same gesture, so
      // one click does both: mark it read, then open the thing it's about.
      // Marking read is fire-and-forget — navigation shouldn't wait on it,
      // and a failed mark is not worth blocking the click over.
      onClick: () => {
        if (!notification.is_read) markRead.mutate(notification.id);
        if (to) {
          setNotificationsOpen(false);
          navigate(to);
        }
      },
    };
  });

  const resolvedName = userName ?? me?.full_name ?? "Admin Cho9chmen";
  const resolvedEmail = me?.email ?? "";

  const dangerItems: ProfileMenuItem[] = [
    {
      label: "Se déconnecter",
      onClick: () => {
        logout.mutate(undefined, {
          onSettled: () => navigate("/backoffice/auth/login"),
        });
      },
      tone: "danger",
      icon: <LogOut className="size-4" />,
    },
    {
      // The "I left it signed in somewhere" door — revokes every session,
      // not just this browser's. Worth having on an admin account in
      // particular, where a forgotten session is the whole store.
      label: "Déconnexion de tous les appareils",
      onClick: () => {
        logoutAll.mutate(undefined, {
          onSettled: () => navigate("/backoffice/auth/login"),
        });
      },
      tone: "danger",
      icon: <LogOut className="size-4" />,
    },
  ];

  return (
    <header
      className={cn(
        "flex h-16 items-center gap-3 border-b border-border bg-white px-4 md:h-18 md:gap-0 md:px-6",
        className,
      )}
    >
      {/* The menu on a section, the way back on a record — as the mobile
          designs have it. A page that sits under another one is reached
          by tapping a row, so going back is what somebody wants there,
          and the drawer is still a tap away at the bottom of the screen. */}
      {onOpenMenu && (
        <IconButton
          type="button"
          variant="ghost"
          size="default"
          onClick={() => {
            if (!chrome.hasParent) return onOpenMenu();
            if (chrome.parentPath) navigate(chrome.parentPath);
            else navigate(-1);
          }}
          aria-label={chrome.hasParent ? "Retour" : "Ouvrir le menu"}
          className="shrink-0 lg:hidden"
        >
          {chrome.hasParent ? (
            <ArrowLeft className="size-5 text-primary" />
          ) : (
            <Menu className="size-5 text-primary" />
          )}
        </IconButton>
      )}

      {/* The page's title on a phone, the search box from md up. There is
          room for one of them at 390px and the designs give it to the
          title; search keeps its own button in the actions on the right. */}
      {chrome.title && (
        <p className="min-w-0 flex-1 truncate text-h4 text-primary md:hidden">
          {chrome.title}
        </p>
      )}

      <div className="ml-auto flex shrink-0 items-center gap-1.5 md:gap-3">

        <Popover.Root open={notificationsOpen} onOpenChange={setNotificationsOpen}>
          <Popover.Trigger asChild>
            <IconButton
              type="button"
              variant="ghost"
              size="default"
              onClick={onNotifications}
              aria-label="Notifications"
            >
              <span className="relative inline-flex size-5 items-center justify-center">
                <BellIcon className="size-5 text-foreground" />

                <span className="pointer-events-none absolute -right-3 -top-3 z-10">
                  <CountBadge count={unreadCount ?? 0} tone="accent" />
                </span>
              </span>
            </IconButton>
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Content
              side="bottom"
              align="end"
              sideOffset={8}
              className="z-50 outline-none"
            >
              <NotificationPopover
                onMarkAllRead={
                  // Gated on unread specifically, not just "the feed has
                  // rows" — otherwise the button stays live after
                  // everything's already read, and clicking it again
                  // re-fires the mutation (and its success toast) for
                  // nothing to actually mark.
                  hasUnread
                    ? () => {
                        markAllRead.mutate(undefined, {
                          onSuccess: () => toast.success("Toutes les notifications ont été marquées comme lues"),
                          onError: () => toast.error("Impossible de marquer les notifications comme lues"),
                        });
                      }
                    : undefined
                }
                notifications={notificationItems}
                onLoadMore={hasNextPage ? () => fetchNextPage() : undefined}
                isLoadingMore={isFetchingNextPage}
              />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        <IconButton
          type="button"
          variant="ghost"
          size="default"
          onClick={onSettings}
          aria-label="Informations"
        >
          <InfoIcon className="size-5 text-foreground" />
        </IconButton>

        <div className="h-7 w-px bg-border" />

        <Popover.Root>
          <Popover.Trigger asChild>
            <button
              type="button"
              onClick={onUserMenu}
              className="flex items-center gap-2.5 rounded-full transition-colors hover:bg-background-subtle data-[state=open]:bg-background-subtle"
            >
              <Avatar src={userAvatar} name={resolvedName} size="sm" />
              <span className="text-overline font-medium text-primary">
                {resolvedName}
              </span>
              <Icon size="sm">
                <ArrowDownIcon className="size-full text-foreground-secondary" />
              </Icon>
            </button>
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Content
              side="bottom"
              align="end"
              sideOffset={8}
              className="z-50 outline-none"
            >
              <ProfileMenu
                name={resolvedName}
                email={resolvedEmail}
                avatarSrc={userAvatar}
                items={profileMenuItems}
                dangerItems={dangerItems}
              />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
    </header>
  );
}
