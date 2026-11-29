import { useState } from "react";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { KPICard } from "@/features/backoffice/components/KpiCard";
import { useOrgStore } from "@/features/org/store";
import { MonthlyReportView } from "@/features/shield/components/MonthlyReportView";
import { useMemberCodes, useOrganizationMonthlyReport } from "@/features/shield/hooks";

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** The company's monthly report: what the shield stopped, and how many browsers are protected. */
export default function OrgInsightsPage() {
  const organizationId = useOrgStore((state) => state.organizationId);
  const [months, setMonths] = useState(6);
  const { data, isLoading } = useOrganizationMonthlyReport(organizationId, months);
  const { data: members = [] } = useMemberCodes(organizationId);
  const [now] = useState(() => Date.now());

  const devices = members.flatMap((m) => m.devices);
  const activeDevices = devices.filter((d) => now - new Date(d.last_seen_at ?? d.connected_at).getTime() < WEEK).length;
  const protectedMembers = members.filter((m) => m.devices.length > 0).length;
  const coverage = members.length ? Math.round((protectedMembers / members.length) * 100) : 0;

  return (
    <>
      <AdminPageHeader
        title="Rapports"
        subtitle="Ce que le bouclier a arrêté pour votre entreprise, mois par mois. Compteurs uniquement : jamais un nom ni une adresse visitée."
      />
      <div className="flex flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
        <MonthlyReportView
          report={data}
          isLoading={isLoading}
          months={months}
          onMonthsChange={setMonths}
          scope="company"
          extraKpis={
            <>
              <KPICard title="Membres protégés" value={`${protectedMembers} / ${members.length}`} />
              <KPICard title="Couverture de l'équipe" value={`${coverage} %`} />
              <KPICard title="Navigateurs connectés" value={String(devices.length)} />
              <KPICard title="Navigateurs actifs (7 j)" value={String(activeDevices)} />
            </>
          }
        />
      </div>
    </>
  );
}
