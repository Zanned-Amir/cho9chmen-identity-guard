import { useTranslation } from "react-i18next";
import { Avatar, Spinner } from "@/components/ui";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { filterEq } from "@/lib/nestPaginateFilters";
import { useAdminActivityLog } from "../hooks";
import {
  describeActivity,
  formatActivityChanges,
  formatActivityMessage,
  formatActivityReason,
  formatRelativeTime,
} from "../utils";

interface ActivityHistoryProps {
  /** Journal target type, e.g. "product", "category", "brand". */
  targetType: string;
  targetId: number;
  title?: string;
  limit?: number;
}

/**
 * The Journal d'activité entries of one item: who changed what, and when.
 * Renders nothing for a user without admin-activity-log:read, the same
 * permission the Journal page itself requires.
 */
export function ActivityHistory({
  targetType,
  targetId,
  title = "Historique des actions",
  limit = 20,
}: ActivityHistoryProps) {
  const { t } = useTranslation();
  const ability = useAppAbility();
  const canRead = ability.can("read", "admin-activity-log");

  const { data, isLoading, isError } = useAdminActivityLog(
    {
      limit,
      filters: {
        target_type: filterEq(targetType),
        target_id: filterEq(String(targetId)),
      },
    },
    { enabled: canRead },
  );

  if (!canRead) return null;
  const entries = data?.data ?? [];

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-body font-semibold text-foreground">{title}</h3>

      {isLoading ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : isError ? (
        <p className="text-body-sm text-error">L’historique n’a pas pu être chargé.</p>
      ) : entries.length === 0 ? (
        <p className="text-body-sm text-foreground-muted">
          Aucune action enregistrée pour le moment.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border-subtle rounded-xl border border-border-subtle bg-white">
          {entries.map((entry) => {
            const changes = formatActivityChanges(entry.metadata?.changes);
            const message = formatActivityMessage(t, entry);
            const reason = formatActivityReason(t, entry);
            return (
              <li key={entry.id} className="flex items-start gap-3 px-4 py-3">
                <Avatar
                  name={entry.actor_name ?? "Système"}
                  size="sm"
                  className="size-7 shrink-0 text-caption"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="text-body-sm text-foreground">
                      <span className="font-semibold">{entry.actor_name ?? "Système"}</span>{" "}
                      {describeActivity(entry, { withTarget: false }).toLowerCase()}
                    </span>
                    <span
                      className="text-caption text-foreground-muted"
                      title={new Date(entry.created_at).toLocaleString("fr-FR")}
                    >
                      {formatRelativeTime(entry.created_at)}
                    </span>
                  </div>
                  {message && (
                    <span className="text-caption text-foreground-secondary">{message}</span>
                  )}
                  {reason && (
                    <span className="text-caption text-foreground-secondary">{reason}</span>
                  )}
                  {changes.map((change) => (
                    <span key={change} className="text-caption text-foreground-secondary">
                      {change}
                    </span>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
