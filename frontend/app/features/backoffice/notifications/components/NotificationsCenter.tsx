import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Bell, CheckCheck, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { Button, ChipTabs, Spinner, StatusPill } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { Notification } from "../api";
import {
  formatNotification,
  formatNotificationStatus,
  formatNotificationTimestamp,
  resolveNotificationLink,
} from "../format";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationsFeed,
  useUnreadNotificationsCount,
} from "../hooks";

const STATUS_TONE = { urgent: "error", warning: "warning", info: "info", success: "success" } as const;
const STATUS_LABEL = { urgent: "Urgent", warning: "À traiter", info: "Information", success: "Terminé" } as const;

/** Readable labels for the payload fields shown in the detail panel. */
const FIELD_LABEL: Record<string, string> = {
  fake_domain: "Fausse adresse",
  imitated_domain: "Page imitée",
  detections: "Détections",
  organization_name: "Entreprise",
  domains: "Domaines",
  domain: "Domaine",
  reports: "Signalements",
  is_test: "Alerte de test",
  ip_address: "Adresse IP",
  device: "Appareil",
  message: "Message",
};
const HIDDEN_FIELDS = new Set(["organization_id"]);

const fullDate = (value: string) =>
  new Date(value).toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short" });

const formatValue = (value: unknown) => {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
};

/**
 * Full notifications page: list on the left, the selected notification in detail on the right
 * (what happened, when, every field, and where to act on it).
 */
export function NotificationsCenter() {
  const navigate = useNavigate();
  const [view, setView] = useState("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useNotificationsFeed(20);
  const { data: unreadCount } = useUnreadNotificationsCount();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const all = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data]);
  const rows = view === "unread" ? all.filter((n) => !n.is_read) : all;
  const selected = rows.find((n) => n.id === selectedId) ?? rows[0] ?? null;

  const select = (notification: Notification) => {
    setSelectedId(notification.id);
    if (!notification.is_read) markRead.mutate(notification.id);
  };

  return (
    <div className="flex flex-col gap-5 px-4 py-5 md:px-8 md:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ChipTabs
          value={view}
          onValueChange={setView}
          tabs={[
            { value: "all", label: "Toutes", count: all.length },
            { value: "unread", label: "Non lues", count: unreadCount ?? 0 },
          ]}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={!unreadCount || markAllRead.isPending}
          onClick={() =>
            markAllRead.mutate(undefined, {
              onSuccess: () => toast.success("Toutes les notifications sont lues"),
              onError: () => toast.error("Impossible de marquer les notifications comme lues"),
            })
          }
        >
          <CheckCheck className="size-4" />
          Tout marquer comme lu
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Bell className="size-7 text-primary" />}
          title={view === "unread" ? "Tout est lu" : "Aucune notification"}
          description="Les alertes d'imitation, les domaines à vérifier et les signalements apparaîtront ici."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <ul className="flex max-h-[calc(100vh-260px)] flex-col overflow-y-auto rounded-2xl border border-border-subtle bg-white">
            {rows.map((notification) => {
              const text = formatNotification(notification);
              const status = formatNotificationStatus(notification);
              const active = selected?.id === notification.id;
              return (
                <li key={notification.id} className="border-b border-border-subtle last:border-b-0">
                  <button
                    type="button"
                    onClick={() => select(notification)}
                    className={cn(
                      "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors",
                      active ? "bg-navy-50" : "hover:bg-background-subtle",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-1.5 size-2 shrink-0 rounded-full",
                        notification.is_read ? "bg-transparent ring-1 ring-border" : "bg-accent",
                      )}
                      aria-label={notification.is_read ? "Lue" : "Non lue"}
                    />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className={cn("truncate text-body-sm", notification.is_read ? "text-foreground" : "font-semibold text-foreground")}>
                        {text.title}
                      </span>
                      {text.detail && <span className="truncate text-caption text-foreground-secondary">{text.detail}</span>}
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-caption text-foreground-muted">{formatNotificationTimestamp(notification.created_at)}</span>
                      {status !== "info" && <span className={cn("size-1.5 rounded-full", status === "urgent" ? "bg-error" : status === "warning" ? "bg-warning" : "bg-success")} />}
                    </span>
                  </button>
                </li>
              );
            })}
            {hasNextPage && (
              <li>
                <button
                  type="button"
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                  className="w-full py-3 text-body-sm font-medium text-primary hover:bg-background-subtle disabled:text-foreground-muted"
                >
                  {isFetchingNextPage ? "Chargement…" : "Charger plus"}
                </button>
              </li>
            )}
          </ul>

          {selected && <NotificationDetail notification={selected} onOpen={(to) => navigate(to)} />}
        </div>
      )}
    </div>
  );
}

function NotificationDetail({ notification, onOpen }: { notification: Notification; onOpen: (to: string) => void }) {
  const text = formatNotification(notification);
  const status = formatNotificationStatus(notification);
  const link = resolveNotificationLink(notification);
  const fields = Object.entries(notification.data ?? {}).filter(([key]) => !HIDDEN_FIELDS.has(key));

  return (
    <article className="flex h-fit flex-col gap-5 rounded-2xl border border-border-subtle bg-white p-6">
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</StatusPill>
        {notification.is_read ? (
          <StatusPill tone="neutral">Lue</StatusPill>
        ) : (
          <StatusPill tone="info">Nouvelle</StatusPill>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="text-h4 text-primary">{text.title}</h2>
        {text.detail && <p className="text-body text-foreground-secondary">{text.detail}</p>}
        <p className="text-caption text-foreground-muted">{fullDate(notification.created_at)}</p>
      </div>

      {fields.length > 0 && (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 rounded-xl bg-background-subtle p-4 sm:grid-cols-2">
          {fields.map(([key, value]) => (
            <div key={key} className="flex min-w-0 flex-col">
              <dt className="text-caption text-foreground-muted">{FIELD_LABEL[key] ?? key}</dt>
              <dd className="break-words text-body-sm text-foreground" dir="auto">
                {formatValue(value)}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {notification.type === "guard.company_imitation" && (
        <p className="text-body-sm text-foreground-secondary">
          Cette alerte ne contient aucun nom d'employé ni historique de navigation : seulement la fausse adresse et un nombre.
          Prévenez vos équipes et demandez le retrait de la page à son hébergeur.
        </p>
      )}

      {link && (
        <Button type="button" className="self-start" onClick={() => onOpen(link)}>
          <ExternalLink className="size-4" />
          Ouvrir
        </Button>
      )}
    </article>
  );
}
