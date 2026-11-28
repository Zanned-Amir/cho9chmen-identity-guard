import { Avatar, StatusPill } from "@/components/ui";
import { Eye, UserX, UserCheck, KeyRound, ShieldCheck, Trash2 } from "lucide-react";
import { type Column, DataTable } from "@/features/backoffice/components/DataTable";
import { DropdownActionMenu } from "@/features/backoffice/components/DropDownActionsMenu";
import { useAuthStore } from "@/features/auth/store";
import { CurrentUserTag } from "@/features/backoffice/components/CurrentUserTag";
import type { Member } from "../api";
import {
  formatRelativeTime,
  resolveMemberDisplayStatus,
  MEMBER_STATUS_LABELS,
  MEMBER_STATUS_CLASSNAMES,
} from "../utils";
import { cn } from "@/lib/utils";

interface MembersTableProps {
  members: Member[];
  onView?: (member: Member) => void;
  onSuspend: (member: Member) => void;
  onUnsuspend: (member: Member) => void;
  onResetPassword: (member: Member) => void;
  onRemove: (member: Member) => void;
  canManage: boolean;
  /** Admin/super_admin only by default — a separate grant from
   * canManage (users:update), so editing a member's profile doesn't
   * automatically let you hand out roles too. */
  canAssignRole?: boolean;
  onChangeRole?: (member: Member) => void;
  pagination?: "pages" | "infinite";
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
  totalCount?: number;
}

export function MembersTable({
  members,
  onView,
  onSuspend,
  onUnsuspend,
  onResetPassword,
  onRemove,
  canManage,
  canAssignRole,
  onChangeRole,
  pagination,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  totalCount,
}: MembersTableProps) {
  const me = useAuthStore((state) => state.me);

  const columns: Column<Member>[] = [
    {
      key: "member",
      header: "Membre",
      width: "26%",
      render: (row) => (
        <div className="flex items-center gap-2">
          <Avatar name={row.full_name} size="sm" className="size-7 text-caption" />
          <span className="truncate text-body-sm text-foreground">
            {row.full_name}
          </span>
          {row.id === me?.id && <CurrentUserTag />}
        </div>
      ),
    },
    {
      key: "email",
      header: "E-mail",
      width: "24%",
      render: (row) => (
        <span className="truncate text-body-sm text-foreground-secondary">
          {row.email}
        </span>
      ),
    },
    {
      key: "role",
      header: "Rôle",
      width: "18%",
      render: (row) => {
        const label = row.roles?.[0]?.label ?? row.roles?.[0]?.name ?? "Rôle inconnu";
        return row.roles?.length ? (
          <StatusPill tone="info">{label}</StatusPill>
        ) : (
          <span className="text-body-sm text-foreground-muted">Aucun rôle</span>
        );
      },
    },
    {
      key: "status",
      header: "Statut",
      width: "12%",
      render: (row) => {
        const displayStatus = resolveMemberDisplayStatus(row);
        return (
          <span
            className={cn(
              "text-body-sm font-semibold",
              MEMBER_STATUS_CLASSNAMES[displayStatus],
            )}
          >
            {MEMBER_STATUS_LABELS[displayStatus]}
          </span>
        );
      },
    },
    {
      key: "last_activity",
      header: "Dernière activité",
      width: "18%",
      render: (row) => (
        <span className="text-caption text-foreground-muted">
          {formatRelativeTime(row.last_login_at)}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={members}
      getRowId={(row) => String(row.id)}
      selectable={false}
      onRowClick={onView}
      pagination={pagination}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      onLoadMore={onLoadMore}
      totalCount={totalCount}
      actions={(row) => {
        const displayStatus = resolveMemberDisplayStatus(row);
        return (
          <DropdownActionMenu
            actions={[
              {
                label: "Voir le profil",
                icon: <Eye className="size-4" />,
                onClick: () => onView?.(row),
              },
              // UserLevelGuard refuses every one of these — update,
              // suspend/unsuspend, reset-password, assign_role, remove —
              // the instant the target is your own account, regardless of
              // permissions ("You cannot modify your own user account").
              // Hidden entirely on your own row instead of failing on
              // click with a confusing 403.
              ...(canManage && row.id !== me?.id
                ? [
                    { type: "divider" as const },
                    {
                      label: "Réinitialiser le mot de passe",
                      icon: <KeyRound className="size-4" />,
                      onClick: () => onResetPassword(row),
                    },
                    ...(canAssignRole && onChangeRole
                      ? [
                          {
                            label: "Changer le rôle",
                            icon: <ShieldCheck className="size-4" />,
                            onClick: () => onChangeRole(row),
                          },
                        ]
                      : []),
                    displayStatus === "suspended"
                      ? {
                          label: "Réactiver le membre",
                          icon: <UserCheck className="size-4" />,
                          onClick: () => onUnsuspend(row),
                        }
                      : {
                          label: "Suspendre le membre",
                          icon: <UserX className="size-4" />,
                          onClick: () => onSuspend(row),
                        },
                    {
                      label: "Retirer le membre",
                      icon: <Trash2 className="size-4" />,
                      destructive: true,
                      onClick: () => onRemove(row),
                      confirm: {
                        icon: <Trash2 className="size-5" />,
                        iconVariant: "danger" as const,
                        title: "Retirer ce membre ?",
                        description: `${row.full_name} perdra immédiatement l'accès au backoffice. Cette action est réversible depuis la corbeille des utilisateurs.`,
                        confirmLabel: "Retirer",
                        confirmVariant: "danger" as const,
                      },
                    },
                  ]
                : []),
            ]}
          />
        );
      }}
    />
  );
}
