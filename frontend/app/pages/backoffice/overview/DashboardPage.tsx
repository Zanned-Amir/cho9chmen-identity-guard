import { useState } from "react";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { GuardStatsView } from "@/features/shield/components/GuardStatsView";
import { useGuardStats } from "@/features/shield/hooks";

/** Platform-wide protection activity: counts only, across every user and company. */
export default function DashboardPage() {
  const [days, setDays] = useState(30);
  const { data, isLoading } = useGuardStats(days);

  return (
    <RequirePermission action="read" resource="security">
      <AdminPageHeader
        title="Tableau de bord"
        subtitle="Activité du bouclier Cho9chmen : pages vérifiées, saisies bloquées, marques imitées."
      />
      <div className="px-4 py-5 md:px-8 md:py-8">
        <GuardStatsView stats={data} isLoading={isLoading} days={days} onDaysChange={setDays} />
      </div>
    </RequirePermission>
  );
}
