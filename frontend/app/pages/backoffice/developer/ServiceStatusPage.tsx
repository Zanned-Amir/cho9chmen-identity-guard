import { RefreshCw, ServerCog } from "lucide-react";
import { Button, Card, Spinner, StatusPill } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { SubNav } from "@/features/backoffice/components/SubNav";
import { EmptyState } from "@/components/common/EmptyState";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { useDeveloperTabs } from "@/features/backoffice/developer/constants";
import {
  SERVICE_GROUP_LABELS,
  SERVICE_STATE_LABELS,
  useServiceStatus,
  type ServiceStatus,
} from "@/features/backoffice/developer/service-status";

/**
 * What every external dependency is doing.
 *
 * Exists because "it's broken" was not answerable from inside the
 * backoffice: a missing token, a switched-off integration and a third
 * party being down all looked the same — nothing happening — and telling
 * them apart meant reading server logs.
 *
 * Deliberately says which of the two questions it answered for each row.
 * "Configuré" is read from the environment and is never wrong;
 * "joignable" means a real call was made. A service can be perfectly
 * configured and still down, and the fix is different each way.
 */
function ServiceStatusPageContent() {
  const developerTabs = useDeveloperTabs();
  const { data, isLoading, isError, isFetching, refetch } = useServiceStatus();

  const services = data?.services ?? [];

  const groups = services.reduce<Record<string, ServiceStatus[]>>(
    (acc, service) => {
      (acc[service.group] ??= []).push(service);
      return acc;
    },
    {},
  );

  // Anything a developer opened this page to find. Shown first because
  // the list is otherwise mostly green and the broken row is the point.
  const problems = services.filter(
    (service) => service.state === "down" || service.state === "degraded",
  );

  return (
    <>
      <AdminPageHeader
        breadcrumbs={[
          { label: "Tableau de bord", to: "/backoffice/overview/dashboard" },
          { label: "Développeur", to: "/backoffice/developer" },
          { label: "État des services" },
        ]}
        title="État des services"
        subtitle="Les services extérieurs dont la boutique dépend, et ce qu'ils répondent en ce moment."
        actions={
          <Button
            variant="secondary"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={isFetching ? "size-4 animate-spin" : "size-4"} />
            Actualiser
          </Button>
        }
      />

      <SubNav items={developerTabs} />

      <div className="flex flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : isError ? (
          <EmptyState
            icon={<ServerCog className="size-6" />}
            title="Diagnostic indisponible"
            description="Le serveur n'a pas répondu. Vérifiez qu'il tourne, puis réessayez."
          />
        ) : (
          <>
            {problems.length > 0 && (
              <Card elevation="flat" padding="md" className="border-error/30">
                <p className="text-body-sm font-medium text-error">
                  {problems.length === 1
                    ? "Un service ne répond pas"
                    : `${problems.length} services ne répondent pas`}
                </p>
                <p className="mt-1 text-caption text-foreground-secondary">
                  {problems.map((service) => service.label).join(" · ")}
                </p>
              </Card>
            )}

            {Object.entries(groups).map(([group, rows]) => (
              <div key={group} className="flex flex-col gap-3">
                <h3 className="text-h4 text-foreground">
                  {SERVICE_GROUP_LABELS[
                    group as ServiceStatus["group"]
                  ] ?? group}
                </h3>

                {rows.map((service) => {
                  const state = SERVICE_STATE_LABELS[service.state];

                  return (
                    <Card
                      key={service.key}
                      elevation="flat"
                      padding="md"
                      className="flex flex-col gap-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-body-sm font-medium text-foreground">
                          {service.label}
                        </span>

                        <div className="flex items-center gap-2.5">
                          {/* The latency is the evidence the check really
                              ran, and the first hint when something is
                              technically up but unusably slow. */}
                          {service.latency_ms !== null && (
                            <span className="text-caption text-foreground-muted">
                              {service.latency_ms} ms
                            </span>
                          )}
                          <StatusPill tone={state.tone} icon={state.icon}>
                            {state.label}
                          </StatusPill>
                        </div>
                      </div>

                      <p className="text-caption text-foreground-secondary">
                        {service.detail}
                      </p>

                      <p className="text-caption text-foreground-muted">
                        {service.configured
                          ? "Configuré"
                          : "Identifiants absents"}
                        {" · "}
                        {service.reachable === null
                          ? "non testé en direct"
                          : service.reachable
                            ? "joignable"
                            : "injoignable"}
                        {!service.required && " · facultatif"}
                      </p>
                    </Card>
                  );
                })}
              </div>
            ))}

            {data && (
              <p className="text-caption text-foreground-muted">
                Vérifié à{" "}
                {new Date(data.checked_at).toLocaleTimeString("fr-FR")}.
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}

export default function ServiceStatusPage() {
  return (
    <RequirePermission action="read" resource="system-log">
      <ServiceStatusPageContent />
    </RequirePermission>
  );
}
