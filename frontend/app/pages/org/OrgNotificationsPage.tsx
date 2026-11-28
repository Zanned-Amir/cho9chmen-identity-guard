import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { NotificationsCenter } from "@/features/backoffice/notifications/components/NotificationsCenter";

export default function OrgNotificationsPage() {
  return (
    <>
      <AdminPageHeader
        title="Notifications"
        subtitle="Les pages qui imitent votre entreprise et les messages de Cho9chmen. Jamais le nom d'un employé."
      />
      <NotificationsCenter />
    </>
  );
}
