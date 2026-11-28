import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Divider, HelperText } from "@/components/ui";

// --- NotificationDot ---

const notificationDotVariants = cva("mt-1.5 size-2 shrink-0 rounded-full", {
  variants: {
    status: {
      urgent: "bg-primary",
      warning: "bg-warning",
      info: "bg-info",
      success: "bg-success",
    },
  },
  defaultVariants: {
    status: "info",
  },
});

export type NotificationStatus = "urgent" | "warning" | "info" | "success";

// --- NotificationItem ---

export interface NotificationItemProps {
  title: string;
  /** The specifics under the title: reference, customer, amount. Optional
   * because some events have nothing to add, and a blank line reads as a
   * rendering bug. */
  detail?: string;
  timestamp: string;
  status?: NotificationStatus;
  // Read/unread now drives the row's own background instead of collapsing
  // the dot to grey — the dot keeps showing the real category color
  // (urgent/warning/info/success) whether or not it's been read, so
  // scanning the list for "what kind of thing is this" still works after
  // marking it read; only the highlight fades.
  isRead?: boolean;
  onClick?: () => void;
  className?: string;
}

export function NotificationItem({
  title,
  detail,
  timestamp,
  status = "info",
  isRead = false,
  onClick,
  className,
}: NotificationItemProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-start gap-3 px-[18px] py-3 text-left transition-colors hover:bg-background-subtle",
        !isRead && "bg-accent/5",
        className,
      )}
    >
      <span className={cn(notificationDotVariants({ status }))} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-medium text-foreground">{title}</span>
        {detail && (
          // Two lines maximum: a long customer e-mail plus a reference
          // would otherwise push the timestamp out of the popover.
          <span className="line-clamp-2 text-body-sm text-foreground-secondary">
            {detail}
          </span>
        )}
        <HelperText tone="neutral">{timestamp}</HelperText>
      </div>
    </button>
  );
}

// --- NotificationPopover ---

export interface NotificationPopoverProps {
  title?: string;
  notifications: NotificationItemProps[];
  onMarkAllRead?: () => void;
  onViewAll?: () => void;
  /** Set while older notifications remain; called when the list is scrolled to its end. */
  onLoadMore?: () => void;
  isLoadingMore?: boolean;
  markAllReadLabel?: string;
  viewAllLabel?: string;
  className?: string;
}

export function NotificationPopover({
  title = "Notifications",
  notifications,
  onMarkAllRead,
  onViewAll,
  onLoadMore,
  isLoadingMore = false,
  markAllReadLabel = "Tout marquer comme lu",
  viewAllLabel = "Voir toutes les notifications",
  className,
}: NotificationPopoverProps) {
  return (
    <div
      className={cn(
        "w-[380px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-border bg-background shadow-lg",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-[18px] pb-3.5 pt-4">
        <h3 className="text-[17px] font-semibold text-foreground">{title}</h3>
        {onMarkAllRead && (
          <button
            onClick={onMarkAllRead}
            className="text-[13px] font-medium text-primary transition-colors hover:text-primary/80"
          >
            {markAllReadLabel}
          </button>
        )}
      </div>

      <Divider />

      {/* Notification list: scrolls inside the popover, never past the screen edge. */}
      <div
        className="max-h-[min(480px,calc(var(--radix-popover-content-available-height,100vh)-80px))] overflow-y-auto overscroll-contain"
        onScroll={(event) => {
          const list = event.currentTarget;
          if (
            onLoadMore &&
            !isLoadingMore &&
            list.scrollTop + list.clientHeight >= list.scrollHeight - 48
          ) {
            onLoadMore();
          }
        }}
      >
        {notifications.length === 0 ? (
          <p className="px-[18px] py-6 text-center text-body-sm text-foreground-muted">
            Aucune notification pour l'instant.
          </p>
        ) : (
          notifications.map((notification, index) => (
            <NotificationItem key={index} {...notification} />
          ))
        )}
        {(onLoadMore || isLoadingMore) && (
          <button
            type="button"
            onClick={onLoadMore}
            disabled={isLoadingMore}
            className="flex w-full items-center justify-center py-3 text-[13px] font-medium text-primary transition-colors hover:text-primary/80 disabled:text-foreground-muted"
          >
            {isLoadingMore ? "Chargement..." : "Voir plus"}
          </button>
        )}
      </div>

      {/* Footer */}
      {onViewAll && (
        <>
          <Divider />
          <button
            onClick={onViewAll}
            className="flex w-full items-center justify-center py-3.5 text-sm font-medium text-primary transition-colors hover:text-primary/80"
          >
            {viewAllLabel}
          </button>
        </>
      )}
    </div>
  );
}
