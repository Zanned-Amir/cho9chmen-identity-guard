import { zodResolver } from "@hookform/resolvers/zod";
import { BellRing } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { SectionCard } from "@/components/common/SectionCard";
import { Button, Input } from "@/components/ui";
import { FormField } from "@/features/backoffice/components/FormField";
import { toastApiError } from "@/lib/api-error";
import type { OrganizationGuardSettings } from "../api";
import {
  useConnectOrganizationAlertWebhook,
  useDisconnectOrganizationAlertWebhook,
  useSendTestCompanyAlert,
  useUpdateOrganizationGuardSettings,
} from "../hooks";

const WEBHOOK = /^https:\/\/(hooks\.slack\.com\/|[a-z0-9-]+\.webhook\.office\.com\/|[a-z0-9.-]+\.logic\.azure\.com(:443)?\/)/i;

const schema = z.object({
  alert_email: z.union([z.literal(""), z.email("Adresse e-mail invalide")]),
});
type Values = z.infer<typeof schema>;

/**
 * "A page is imitating your company" alerts for the security team.
 * They carry the fake address and a count: never an employee, a device or a browsing trail.
 */
export function OrgAlertsCard({ organizationId, settings }: { organizationId: number; settings: OrganizationGuardSettings }) {
  const update = useUpdateOrganizationGuardSettings(organizationId);
  const connectWebhook = useConnectOrganizationAlertWebhook(organizationId);
  const disconnectWebhook = useDisconnectOrganizationAlertWebhook(organizationId);
  const sendTest = useSendTestCompanyAlert(organizationId);
  const [webhookUrl, setWebhookUrl] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { alert_email: settings.alert_email ?? "" } });

  useEffect(() => {
    reset({ alert_email: settings.alert_email ?? "" });
  }, [settings.alert_email, reset]);

  const onSaveEmail = async ({ alert_email }: Values) => {
    try {
      const saved = await update.mutateAsync({ alert_email: alert_email.trim() || null });
      reset({ alert_email: saved.alert_email ?? "" });
      toast.success(saved.alert_email ? "Contact sécurité enregistré" : "Alertes e-mail désactivées");
    } catch (error) {
      toastApiError(error, "Impossible d'enregistrer le contact sécurité.");
    }
  };

  const onConnectWebhook = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await connectWebhook.mutateAsync(webhookUrl.trim());
      setWebhookUrl("");
      toast.success("Webhook connecté");
    } catch (error) {
      toastApiError(error, "Impossible de connecter ce webhook.");
    }
  };

  const onDisconnectWebhook = async () => {
    try {
      await disconnectWebhook.mutateAsync();
      toast.success("Webhook déconnecté");
    } catch (error) {
      toastApiError(error, "Impossible de déconnecter le webhook.");
    }
  };

  const onSendTest = async () => {
    try {
      const result = await sendTest.mutateAsync();
      const channels = [result.email && "e-mail", result.webhook && "Slack/Teams"].filter(Boolean);
      if (channels.length) toast.success(`Alerte de test envoyée (${channels.join(" + ")})`);
      else toast.error("Aucun canal ne fonctionne : vérifiez l'e-mail ou le webhook.");
    } catch (error) {
      toastApiError(error, "Impossible d'envoyer l'alerte de test.");
    }
  };

  const hasChannel = Boolean(settings.alert_email || settings.alert_webhook_hint);

  return (
    <SectionCard
      icon={BellRing}
      title="Alertes de l'équipe sécurité"
      description="Quand une page qui imite vos pages de connexion est bloquée, votre équipe est prévenue en temps réel : au maximum une alerte par fausse adresse et par heure."
    >
      <form onSubmit={handleSubmit(onSaveEmail)} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <FormField
          className="min-w-0 flex-1"
          label="E-mail du contact sécurité"
          helperText="Une adresse d'équipe de préférence (ex. securite@ma-societe.tn). Laissez vide pour désactiver."
          error={errors.alert_email?.message}
        >
          <Input type="email" autoComplete="off" placeholder="securite@ma-societe.tn" {...register("alert_email")} />
        </FormField>
        <Button type="submit" variant="secondary" disabled={!isDirty || isSubmitting}>
          Enregistrer
        </Button>
      </form>

      {settings.alert_webhook_hint ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border-subtle bg-background-subtle px-4 py-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-label text-green-700">
            <span className="size-2 rounded-full bg-success" /> Webhook connecté
          </span>
          <span className="text-body-sm text-foreground" dir="ltr">
            {settings.alert_webhook_hint}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="ms-auto"
            onClick={onDisconnectWebhook}
            disabled={disconnectWebhook.isPending}
          >
            Déconnecter
          </Button>
        </div>
      ) : (
        <form onSubmit={onConnectWebhook} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <FormField
            className="min-w-0 flex-1"
            label="Webhook Slack ou Microsoft Teams (facultatif)"
            helperText="URL « Incoming webhook » de Slack, ou d'un flux Teams. Chiffrée sur nos serveurs, jamais réaffichée."
          >
            <Input
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://hooks.slack.com/services/…"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
            />
          </FormField>
          <Button type="submit" variant="secondary" disabled={!WEBHOOK.test(webhookUrl.trim()) || connectWebhook.isPending}>
            Connecter
          </Button>
        </form>
      )}

      <div className="flex flex-col gap-3 border-t border-border-subtle pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-caption text-foreground-secondary">
          Une alerte contient la fausse adresse, la page imitée et un nombre de détections. Jamais le nom d'un employé, son
          appareil ou ce qu'il visite.
        </p>
        <Button type="button" onClick={onSendTest} disabled={!hasChannel || sendTest.isPending}>
          {sendTest.isPending ? "Envoi…" : "Envoyer une alerte de test"}
        </Button>
      </div>
    </SectionCard>
  );
}
