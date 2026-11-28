import type { ComponentType, SVGProps } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Avatar, StatusPill } from "@/components/ui";
import { type Column, DataTable } from "@/features/backoffice/components/DataTable";
import type { AdminActivityLogEntry } from "../api";
import {
  activityTargetPath,
  ACTIVITY_TARGETS,
  describeActivity,
  formatActivityChanges,
  formatActivityMessage,
  formatActivityReason,
  resolveActivityDisplay,
} from "../utils";
import {
  StatusCreateIcon,
  StatusDeleteIcon,
  StatusExportIcon,
  StatusImportIcon,
  StatusInfoIcon,
  StatusInvitedIcon,
  StatusLoginIcon,
  StatusSecurityIcon,
  StatusUpdateIcon,
} from "@/assets/svg";

interface ActivityLogTableProps {
  entries: AdminActivityLogEntry[];
}

// Keyed on the badge family, so every action of a family shares its icon.
const ACTIVITY_BADGE_ICONS: Record<string, ComponentType<SVGProps<SVGSVGElement>>> = {
  Connexion: StatusLoginIcon,
  "Sécurité": StatusSecurityIcon,
  "Mise à jour": StatusUpdateIcon,
  Invitation: StatusInvitedIcon,
  Suppression: StatusDeleteIcon,
  "Création": StatusCreateIcon,
  Export: StatusExportIcon,
  Import: StatusImportIcon,
};

export function ActivityLogTable({ entries }: ActivityLogTableProps) {
  const { t } = useTranslation();

  const columns: Column<AdminActivityLogEntry>[] = [
    {
      key: "actor",
      header: "Utilisateur",
      width: "18%",
      render: (row) => (
        <div className="flex items-center gap-2">
          <Avatar
            name={row.actor_name ?? "Système"}
            size="sm"
            className="size-7 text-caption"
          />
          <span className="truncate text-body-sm text-foreground">
            {row.actor_name ?? "Système"}
          </span>
        </div>
      ),
    },
    {
      key: "action",
      header: "Action",
      width: "38%",
      render: (row) => {
        const changes = formatActivityChanges(row.metadata?.changes);
        const message = formatActivityMessage(t, row);
        const reason = formatActivityReason(t, row);
        return (
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-body-sm text-foreground">{describeActivity(row)}</span>
            {/* What exactly happened ("Photo supprimée", "Mode maintenance
                activé"): the sentence above is the same for every update
                of one kind of item. */}
            {message && (
              <span className="truncate text-caption text-foreground-muted">{message}</span>
            )}
            {reason && (
              <span className="truncate text-caption text-foreground-muted">{reason}</span>
            )}
            {changes.map((change) => (
              <span key={change} className="truncate text-caption text-foreground-secondary">
                {change}
              </span>
            ))}
          </div>
        );
      },
    },
    {
      key: "type",
      header: "Type",
      width: "13%",
      render: (row) => {
        const display = resolveActivityDisplay(row.action);
        return (
          <StatusPill tone={display.tone} icon={ACTIVITY_BADGE_ICONS[display.badgeLabel] ?? StatusInfoIcon}>
            {display.badgeLabel}
          </StatusPill>
        );
      },
    },
    {
      key: "target",
      header: "Élément",
      width: "15%",
      render: (row) => {
        const kind = row.target_type ? ACTIVITY_TARGETS[row.target_type]?.label : undefined;
        const path = activityTargetPath(row);
        if (!kind) {
          return <span className="text-body-sm text-foreground-muted">Aucun</span>;
        }
        return path ? (
          <Link
            to={path}
            onClick={(event) => event.stopPropagation()}
            className="text-body-sm font-medium text-accent-text hover:underline"
          >
            {kind}
          </Link>
        ) : (
          <span className="text-body-sm text-foreground">{kind}</span>
        );
      },
    },
    {
      key: "date",
      header: "Date / heure",
      width: "16%",
      render: (row) => (
        <span className="text-caption text-foreground-muted">
          {new Date(row.created_at).toLocaleString("fr-FR", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={entries}
      getRowId={(row) => String(row.id)}
      selectable={false}
      pageSize={Math.max(entries.length, 1)}
    />
  );
}
