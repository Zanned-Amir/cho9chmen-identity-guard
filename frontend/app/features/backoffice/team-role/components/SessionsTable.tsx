import { Avatar, StatusPill } from "@/components/ui";
import { LogOut, Monitor, Smartphone } from "lucide-react";
import { type Column, DataTable } from "@/features/backoffice/components/DataTable";
import { DropdownActionMenu } from "@/features/backoffice/components/DropDownActionsMenu";
import { useAuthStore } from "@/features/auth/store";
import { CurrentUserTag } from "@/features/backoffice/components/CurrentUserTag";
import { cn } from "@/lib/utils";
import { describeUserAgent } from "@/lib/user-agent";
import type { TeamSession } from "../api";
import { formatRelativeTime } from "../utils";
import { StatusActiveIcon, StatusDeviceIcon, StatusInactiveIcon } from "@/assets/svg";

interface SessionsTableProps {
  sessions: TeamSession[];
  onRowClick?: (session: TeamSession) => void;
  onRevoke: (session: TeamSession) => void;
  canManage: boolean;
  /** The admin's own active session — that row shows "Cet appareil" and
   * hides the revoke action (can't close your own session from this page,
   * see Figma "Sessions — menu, états & sécurité"). */
  currentSessionId?: number | null;
  /** Members list already shows the "membre" column — sessions-by-member
   * views don't need to repeat it. */
  showMemberColumn?: boolean;
  pagination?: "pages" | "infinite";
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
  totalCount?: number;
}

export function SessionsTable({
  sessions,
  onRowClick,
  onRevoke,
  canManage,
  currentSessionId = null,
  showMemberColumn = true,
  pagination,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  totalCount,
}: SessionsTableProps) {
  const me = useAuthStore((state) => state.me);
  // Two width sets so columns always fill 100% of the row, whether the
  // "Membre" column is shown (sessions list) or not (a single member's
  // session-detail view).
  const widths = showMemberColumn
    ? { device: "22%", ip: "18%", activity: "18%", status: "16%" }
    : { device: "30%", ip: "24%", activity: "24%", status: "22%" };

  const columns: Column<TeamSession>[] = [
    ...(showMemberColumn
      ? [
          {
            key: "member",
            header: "Membre",
            width: "26%",
            render: (row: TeamSession) => {
              const role = row.user?.roles?.[0];
              return (
                <div className="flex items-center gap-2">
                  <Avatar
                    name={row.user?.full_name ?? `#${row.user_id}`}
                    size="sm"
                    className="size-7 text-caption"
                  />
                  <span className="truncate text-body-sm text-foreground">
                    {row.user?.full_name ?? `Utilisateur #${row.user_id}`}
                    {role && (
                      <span className="text-foreground-muted">
                        {" · "}
                        {role.label ?? role.name}
                      </span>
                    )}
                  </span>
                  {row.user_id === me?.id && <CurrentUserTag />}
                </div>
              );
            },
          } satisfies Column<TeamSession>,
        ]
      : []),
    {
      key: "device",
      header: "Appareil",
      width: widths.device,
      render: (row) => {
        const isMobile = row.device_type?.toLowerCase().includes("mobile");
        const Icon = isMobile ? Smartphone : Monitor;
        const isCurrent = row.id === currentSessionId;
        return (
          <div className="flex items-center gap-2 text-body-sm text-foreground-secondary">
            <Icon
              className={cn(
                "size-4 shrink-0",
                isCurrent ? "text-primary" : "text-foreground-muted",
              )}
            />
            <span className="truncate" title={row.user_agent ?? undefined}>
              {describeUserAgent(row.user_agent) ?? row.device_type ?? "Inconnu"}
            </span>
            {/* Spelled out here too, not just the Statut pill — this is
             * the column people actually scan to tell devices apart. */}
            {isCurrent && (
              <span className="shrink-0 text-caption font-medium text-primary">
                (cet appareil)
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "ip",
      header: "Adresse IP",
      width: widths.ip,
      render: (row) => (
        <span className="text-body-sm text-foreground-secondary">
          {row.ip_address ?? "IP inconnue"}
        </span>
      ),
    },
    {
      key: "last_activity",
      header: "Activité",
      width: widths.activity,
      render: (row) => (
        <span className="text-caption text-foreground-muted">
          {formatRelativeTime(row.last_activity_at)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Statut",
      width: widths.status,
      render: (row) => {
        if (row.id === currentSessionId) {
          return <StatusPill tone="info" icon={StatusDeviceIcon}>Cet appareil</StatusPill>;
        }
        return (
          <StatusPill tone={row.is_active ? "success" : "neutral"} icon={row.is_active ? StatusActiveIcon : StatusInactiveIcon}>
            {row.is_active ? "En ligne" : "Déconnectée"}
          </StatusPill>
        );
      },
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={sessions}
      getRowId={(row) => String(row.id)}
      selectable={false}
      onRowClick={onRowClick}
      rowClassName={(row) =>
        row.id === currentSessionId
          ? "bg-navy-50/70 border-l-4 border-l-primary"
          : row.user_id === me?.id
            ? "bg-navy-50/25"
            : undefined
      }
      pagination={pagination}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      onLoadMore={onLoadMore}
      totalCount={totalCount}
      actions={(row) =>
        canManage && row.is_active && row.id !== currentSessionId ? (
          <DropdownActionMenu
            actions={[
              {
                label: "Déconnecter cette session",
                icon: <LogOut className="size-4" />,
                destructive: true,
                onClick: () => onRevoke(row),
                confirm: {
                  icon: <LogOut className="size-5" />,
                  iconVariant: "danger",
                  title: "Déconnecter cette session ?",
                  description: row.user
                    ? `« ${row.user.full_name} » sera déconnecté(e) de ${row.device_type ?? "cet appareil"}. Il/elle devra se reconnecter avec son mot de passe. Ses données et ses droits ne changent pas.`
                    : "L'appareil associé devra se reconnecter pour continuer à utiliser le backoffice.",
                  confirmLabel: "Déconnecter",
                  confirmVariant: "danger",
                },
              },
            ]}
          />
        ) : null
      }
    />
  );
}
