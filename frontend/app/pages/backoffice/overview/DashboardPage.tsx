import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Building2, MessageSquareWarning } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { GuardStatsView } from "@/features/shield/components/GuardStatsView";
import { useGuardFeedback, useGuardStats, useOrganizationGuardSummaries } from "@/features/shield/hooks";
import { cn } from "@/lib/utils";

function TodoCard({
  icon: Icon,
  count,
  title,
  hint,
  to,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  count: number | undefined;
  title: string;
  hint: string;
  to: string;
}) {
  const active = (count ?? 0) > 0;
  return (
    <Link
      to={to}
      className="group flex items-center gap-4 rounded-2xl border border-border-subtle bg-white p-5 transition-colors hover:border-border"
    >
      <span
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-xl",
          active ? "bg-amber-50 text-warning" : "bg-background-subtle text-foreground-muted",
        )}
      >
        <Icon aria-hidden className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-h4 text-primary">{count ?? "…"}</span>
        <span className="text-label text-foreground">{title}</span>
        <span className="text-body-sm text-foreground-secondary">{hint}</span>
      </span>
      <ArrowRight aria-hidden className="size-5 text-foreground-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

/** Platform-wide protection activity (counts only) and what our team has to review. */
export default function DashboardPage() {
  const [days, setDays] = useState(30);
  const { data, isLoading } = useGuardStats(days);
  const { data: companies } = useOrganizationGuardSummaries({ page: 1, limit: 100 });
  const { data: reports } = useGuardFeedback({ page: 1, limit: 1 });

  const pendingCompanies = companies?.data.filter((c) =>
    c.login_domains.some((d) => !c.approved_login_domains.includes(d)),
  ).length;

  return (
    <RequirePermission action="read" resource="security">
      <AdminPageHeader
        title="Tableau de bord"
        subtitle="Activité du bouclier Cho9chmen : pages vérifiées, saisies bloquées, marques imitées."
      />
      <div className="flex flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TodoCard
            icon={Building2}
            count={pendingCompanies}
            title="Entreprises à vérifier"
            hint="Domaines de connexion déclarés, pas encore approuvés."
            to="/backoffice/shield/companies"
          />
          <TodoCard
            icon={MessageSquareWarning}
            count={reports?.meta.totalItems}
            title="Signalements d'erreur à traiter"
            hint="« C'est une erreur » et « page fausse » envoyés par les utilisateurs."
            to="/backoffice/shield/feedback"
          />
        </div>
        <GuardStatsView stats={data} isLoading={isLoading} days={days} onDaysChange={setDays} />
      </div>
    </RequirePermission>
  );
}
