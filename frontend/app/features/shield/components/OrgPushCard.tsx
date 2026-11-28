import { Smartphone } from "lucide-react";
import { toast } from "sonner";
import { SectionCard } from "@/components/common/SectionCard";
import { Button } from "@/components/ui";
import { toastApiError } from "@/lib/api-error";
import { useOrganizationPushDevices, useSendTestCompanyPush } from "../hooks";

/**
 * Notices to employees' phones (Cho9chmen app joined with the company code):
 * a test, and a heads-up when the company switches between block and warn.
 * The console sees a count only, never which phones.
 */
export function OrgPushCard({ organizationId }: { organizationId: number }) {
  const { data } = useOrganizationPushDevices(organizationId);
  const sendTest = useSendTestCompanyPush(organizationId);
  const devices = data?.devices ?? 0;

  const onTest = async () => {
    try {
      const result = await sendTest.mutateAsync();
      toast.success(
        result.devices === 0
          ? "Aucun téléphone inscrit pour l'instant"
          : `Notification envoyée à ${result.sent} téléphone${result.sent > 1 ? "s" : ""}`,
      );
    } catch (error) {
      toastApiError(error, "Impossible d'envoyer la notification de test.");
    }
  };

  return (
    <SectionCard
      icon={Smartphone}
      title="Notifications mobiles"
      description="Les membres connectés à l'application Cho9chmen (Android) reçoivent les alertes d'imitation et sont prévenus quand vous passez du blocage à l'avertissement."
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-body-sm text-foreground-secondary">
          <span className="text-label text-primary">{devices}</span> téléphone{devices > 1 ? "s" : ""} inscrit
          {devices > 1 ? "s" : ""}. Seul le nombre est visible ici.
        </p>
        <Button type="button" variant="secondary" onClick={onTest} disabled={sendTest.isPending || devices === 0}>
          Envoyer une notification de test
        </Button>
      </div>
    </SectionCard>
  );
}
