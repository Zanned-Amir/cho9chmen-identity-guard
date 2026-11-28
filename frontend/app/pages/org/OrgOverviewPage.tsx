import { useState } from "react";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { useOrgStore } from "@/features/org/store";
import { GuardStatsView } from "@/features/shield/components/GuardStatsView";
import { useOrganizationGuardStats } from "@/features/shield/hooks";

/** The company's protection summary: counts only, no employee names, no URLs. */
export default function OrgOverviewPage() {
  const organizationId = useOrgStore((state) => state.organizationId);
  const [days, setDays] = useState(30);
  const { data, isLoading } = useOrganizationGuardStats(organizationId, days);

  return (
    <>
      <AdminPageHeader
        title="Vue d'ensemble"
        subtitle="Combien de fois le bouclier a protégé vos employés. Aucun nom, aucune adresse visitée."
      />
      <div className="px-4 py-5 md:px-8 md:py-8">
        <GuardStatsView stats={data} isLoading={isLoading} days={days} onDaysChange={setDays} />
      </div>
    </>
  );
}
