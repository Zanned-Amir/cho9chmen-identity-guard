import { useState, type ComponentType, type SVGProps } from "react";
import { FilterToolbar } from "@/components/ui/filter-tool-bar";
import { Spinner, Pagination, Select, StatusPill } from "@/components/ui";
import { Terminal } from "lucide-react";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { TEAM_ROLE_SUBNAV } from "@/features/backoffice/team-role/navigation";
import { useSystemLogs, useSystemLogStats } from "@/features/backoffice/team-role/hooks";
import type { SystemLogEntry } from "@/features/backoffice/team-role/api";
import { cn } from "@/lib/utils";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { StatusCarrierIssueIcon, StatusInfoIcon, StatusOrderCancelledIcon } from "@/assets/svg";

const LEVEL_TONE: Record<
  SystemLogEntry["level"],
  "error" | "warning" | "neutral"
> = {
  error: "error",
  warn: "warning",
  info: "neutral",
};

const LEVEL_ICON: Record<SystemLogEntry["level"], ComponentType<SVGProps<SVGSVGElement>>> = {
  error: StatusOrderCancelledIcon,
  warn: StatusCarrierIssueIcon,
  info: StatusInfoIcon,
};

const LEVEL_LABEL: Record<SystemLogEntry["level"], string> = {
  error: "ERROR",
  warn: "WARN",
  info: "INFO",
};

function SystemLogsPageContent() {
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState<"" | SystemLogEntry["level"]>("");
  const [page, setPage] = useState(1);
  const [expandedReqId, setExpandedReqId] = useState<string | null>(null);

  const { data: stats } = useSystemLogStats();
  const { data, isLoading, isError } = useSystemLogs({
    search,
    level: level || undefined,
    page,
    limit: 25,
  });

  const entries = data?.data ?? [];
  const totalPages = data?.meta.totalPages ?? 1;

  return (
    <>
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Équipe & rôles", to: "/backoffice/team/members" },
          { label: "Logs système" },
        ]}
        title="Logs système"
        subtitle="Journal technique des applications, rôle Développeur."
      />

      <SubNav items={TEAM_ROLE_SUBNAV} />

      <div className="flex flex-col gap-6 px-4 md:px-8 py-5 md:py-8">
        {stats && (
          <div className="flex flex-wrap items-center gap-3">
            <StatChip tone="error" value={stats.errors} label="erreurs (24h)" />
            <StatChip
              tone="warning"
              value={stats.warnings}
              label="avertissements"
            />
            <StatChip tone="neutral" value={stats.requests} label="requêtes" />
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <FilterToolbar
              searchPlaceholder="Que recherchez-vous ?"
              onSearchChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              hideFilters={true}
            />
          </div>
          <div className="w-full sm:w-48">
            <Select
              value={level}
              onChange={(value) => {
                setLevel(value as "" | SystemLogEntry["level"]);
                setPage(1);
              }}
            >
              <option value="">Niveau : Tous</option>
              <option value="info">INFO</option>
              <option value="warn">WARN</option>
              <option value="error">ERROR</option>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : isError ? (
          <p className="py-16 text-center text-body-sm text-error">
            Impossible de charger les logs système.
          </p>
        ) : entries.length === 0 ? (
          <EmptyState
            icon={<Terminal className="h-8 w-8 text-primary" />}
            title="Aucun log pour le moment"
            description="Les requêtes et erreurs de l'API apparaîtront ici au fur et à mesure."
          />
        ) : (
          <>
            <div className="overflow-hidden rounded-xl border border-border bg-white">
              <div className="flex items-center gap-4 border-b border-border bg-background-subtle px-5 py-3">
                <span className="w-24 shrink-0 text-caption uppercase text-foreground-muted">
                  Horodatage
                </span>
                <span className="w-20 shrink-0 text-caption uppercase text-foreground-muted">
                  Niveau
                </span>
                <span className="w-32 shrink-0 text-caption uppercase text-foreground-muted">
                  Service
                </span>
                <span className="flex-1 text-caption uppercase text-foreground-muted">
                  Message
                </span>
                <span className="w-24 shrink-0 text-right text-caption uppercase text-foreground-muted">
                  Req. ID
                </span>
              </div>

              {entries.map((entry) => {
                const isExpanded = expandedReqId === entry.req_id;
                return (
                  <div
                    key={entry.req_id}
                    className="border-b border-border last:border-b-0"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedReqId(isExpanded ? null : entry.req_id)
                      }
                      className={cn(
                        "flex w-full items-center gap-4 px-5 py-3 text-left transition-colors hover:bg-background-subtle",
                        entry.level === "error" && "bg-red-50/40",
                      )}
                    >
                      <span className="w-24 shrink-0 text-caption text-foreground-muted">
                        {new Date(entry.created_at).toLocaleTimeString("fr-FR")}
                      </span>
                      <span className="w-20 shrink-0">
                        <StatusPill tone={LEVEL_TONE[entry.level]} icon={LEVEL_ICON[entry.level]}>
                          {LEVEL_LABEL[entry.level]}
                        </StatusPill>
                      </span>
                      <span className="w-32 shrink-0 truncate text-body-sm font-medium text-foreground">
                        {entry.service}
                      </span>
                      <span className="flex-1 truncate text-body-sm text-foreground-secondary">
                        {entry.message}
                      </span>
                      <span className="w-24 shrink-0 text-right text-caption text-foreground-muted">
                        {entry.req_id}
                      </span>
                    </button>

                    {isExpanded && entry.stack && (
                      <pre className="overflow-x-auto bg-primary px-5 py-4 text-caption text-white">
                        {entry.stack}
                      </pre>
                    )}
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="flex justify-end">
                <Pagination
                  currentPage={page}
                  totalPages={totalPages}
                  onPageChange={setPage}
                />
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

function StatChip({
  tone,
  value,
  label,
}: {
  tone: "error" | "warning" | "neutral";
  value: number;
  label: string;
}) {
  const toneClasses = {
    error: "bg-red-50 text-error",
    warning: "bg-amber-50 text-warning",
    neutral: "bg-background-subtle text-foreground-secondary",
  } as const;

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 rounded-full px-4 py-2 text-body-sm",
        toneClasses[tone],
      )}
    >
      <span className="font-semibold">{value.toLocaleString("fr-FR")}</span>
      <span>{label}</span>
    </div>
  );
}

/** Gated on system-log:read — the sidebar hides this section without
 * it, but the route stayed reachable by URL. */
export default function SystemLogsPage() {
  return (
    <RequirePermission action="read" resource="system-log">
      <SystemLogsPageContent />
    </RequirePermission>
  );
}
