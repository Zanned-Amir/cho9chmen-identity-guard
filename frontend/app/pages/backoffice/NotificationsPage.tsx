import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { NotificationsCenter } from "@/features/backoffice/notifications/components/NotificationsCenter";

export default function NotificationsPage() {
  return (
    <>
      <AdminPageHeader
        breadcrumbs={[{ label: "Tableau de bord", to: "/backoffice/overview/dashboard" }, { label: "Notifications" }]}
        title="Notifications"
        subtitle="Domaines d'entreprise à vérifier, pages signalées comme fausses et alertes du service."
      />
      <NotificationsCenter />
    </>
  );
}
