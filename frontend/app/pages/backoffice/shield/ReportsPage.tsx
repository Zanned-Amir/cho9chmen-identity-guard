import { useState } from "react";
import { RequirePermission } from "@/features/auth/components/RequirePermission";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { MonthlyReportView } from "@/features/shield/components/MonthlyReportView";
import { useGuardMonthlyReport } from "@/features/shield/hooks";

/** Platform-wide monthly report: aggregate counters across all users and companies. */
export default function ReportsPage() {
  const [months, setMonths] = useState(6);
  const { data, isLoading } = useGuardMonthlyReport(months);
  return (
    <RequirePermission action="read" resource="security">
      <AdminPageHeader
        title="Rapports mensuels"
        subtitle="Indicateurs de protection de toute la plateforme, mois par mois. Compteurs uniquement."
      />
      <div className="flex flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
        <MonthlyReportView report={data} isLoading={isLoading} months={months} onMonthsChange={setMonths} scope="platform" />
      </div>
    </RequirePermission>
  );
}
