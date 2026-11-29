import { Ban, Copy, KeyRound, Laptop, Minus, Plus, RefreshCw, RotateCcw, Send, ShieldCheck, Unplug, UserMinus } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { SectionCard } from "@/components/common/SectionCard";
import { Avatar, Button, Spinner, StatusPill } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { useRemoveMember, useSendEnrollmentCode, useSetMemberStatus } from "@/features/org/hooks";
import { useOrgStore } from "@/features/org/store";
import { useMemberCodeActions, useMemberDetail } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";
import { describeUserAgent } from "@/lib/user-agent";
import { useModal } from "@/lib/context/ModalContext";
import { cn } from "@/lib/utils";

const WEEK = 7 * 24 * 60 * 60 * 1000;
const formatDate = (value: string | null, withTime = true) =>
  value
    ? new Date(value).toLocaleString("fr-FR", withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" })
    : "—";

const STATUS = {
  active: { tone: "success", label: "Actif" },
  suspended: { tone: "error", label: "Suspendu" },
} as const;

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-caption text-foreground-muted">{label}</span>
      <span className="text-body-sm font-semibold text-foreground">{value}</span>
    </div>
  );
}

/** One member: profile, personal code, device limit and browsers. Device status only, never browsing. */
export default function OrgMemberDetailPage() {
  const navigate = useNavigate();
  const userId = Number(useParams().userId);
  const organizationId = useOrgStore((state) => state.organizationId);
  const { data: member, isLoading } = useMemberDetail(organizationId, userId);
  const { updateMax, rotate, revoke } = useMemberCodeActions(organizationId);
  const sendCode = useSendEnrollmentCode(organizationId);
  const setStatus = useSetMemberStatus(organizationId);
  const remove = useRemoveMember(organizationId);
  const { openConfirmModal } = useModal();
  // Captured once per visit; "active" means seen in the last 7 days.
  const [now] = useState(() => Date.now());

  if (isLoading || !member) {
    return (
      <div className="flex justify-center py-24">
        {isLoading ? <Spinner /> : <p className="text-body text-foreground-muted">Membre introuvable.</p>}
      </div>
    );
  }

  const name = member.full_name || member.email;
  const active = member.status === "active";
  const connected = member.devices.filter((d) => !d.revoked_at);
  const history = member.devices.filter((d) => d.revoked_at);
  const status = STATUS[member.status as keyof typeof STATUS] ?? { tone: "neutral" as const, label: member.status };

  const run = async (action: () => Promise<unknown>, success: string, failure: string) => {
    try {
      await action();
      toast.success(success);
    } catch (error) {
      toastApiError(error, failure);
    }
  };

  const confirmRotate = () =>
    openConfirmModal({
      icon: <RefreshCw className="size-5" />,
      iconVariant: "warning",
      title: "Générer un nouveau code ?",
      description: "L'ancien code ne pourra plus connecter de navigateur. Les navigateurs déjà connectés restent protégés. Le nouveau code part par e-mail.",
      confirmLabel: "Générer",
      onConfirm: () => run(() => rotate.mutateAsync(userId), "Nouveau code envoyé", "Impossible de générer un nouveau code."),
    });

  const confirmRevoke = (id: number, label: string | null) =>
    openConfirmModal({
      icon: <Unplug className="size-5" />,
      iconVariant: "danger",
      title: `Déconnecter « ${label ?? "ce navigateur"} » ?`,
      description: "Ce navigateur ne sera plus relié à l'entreprise. Le membre pourra le reconnecter avec son code.",
      confirmLabel: "Déconnecter",
      confirmVariant: "danger",
      onConfirm: () => run(() => revoke.mutateAsync(id), "Navigateur déconnecté", "Impossible de déconnecter ce navigateur."),
    });

  const confirmStatus = () =>
    openConfirmModal({
      icon: active ? <Ban className="size-5" /> : <RotateCcw className="size-5" />,
      iconVariant: active ? "danger" : "warning",
      title: active ? `Suspendre l'accès de ${name} ?` : `Réactiver l'accès de ${name} ?`,
      description: active
        ? "Il ne peut plus ouvrir la console ni recevoir les alertes de l'entreprise, jusqu'à sa réactivation."
        : "Il retrouve l'accès à la console et aux alertes de l'entreprise.",
      confirmLabel: active ? "Suspendre" : "Réactiver",
      confirmVariant: active ? "danger" : "primary",
      onConfirm: () =>
        run(
          () => setStatus.mutateAsync({ userId, status: active ? "suspended" : "active" }),
          active ? "Accès suspendu" : "Accès réactivé",
          "Impossible de modifier l'accès.",
        ),
    });

  const confirmRemove = () =>
    openConfirmModal({
      icon: <UserMinus className="size-5" />,
      iconVariant: "danger",
      title: `Retirer ${name} de l'entreprise ?`,
      description: "Il perd l'accès à la console et aux alertes. Pour revenir, il faudra l'inviter à nouveau.",
      confirmLabel: "Retirer",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await remove.mutateAsync(userId);
          toast.success("Membre retiré");
          navigate("/org/members");
        } catch (error) {
          toastApiError(error, "Impossible de retirer ce membre.");
        }
      },
    });

  return (
    <>
      <AdminPageHeader
        title={name}
        breadcrumbs={[{ label: "Membres", to: "/org/members" }, { label: name }]}
        badge={<StatusPill tone={status.tone}>{status.label}</StatusPill>}
      />
      <div className="flex max-w-5xl flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
        <div className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-white p-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name={name} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-h4 text-foreground">{name}</p>
              <p className="truncate text-body-sm text-foreground-secondary">{member.email}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
            <Fact label="Rôle" value={member.role.label ?? member.role.name ?? "—"} />
            <Fact label="Membre depuis" value={formatDate(member.joined_at, false)} />
            <Fact label="Navigateurs" value={active ? `${connected.length} / ${member.max_devices ?? "—"}` : String(connected.length)} />
            <Fact label="Protégé" value={connected.length > 0 ? "Oui" : "Non"} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SectionCard title="Code personnel" icon={KeyRound} description="Envoyé par e-mail et visible dans l'application Android. Il change automatiquement chaque semaine.">
            {active && member.code ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-xl bg-primary px-4 py-2.5 font-mono text-h4 tracking-[0.2em] text-white" dir="ltr">
                    {member.code}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => navigator.clipboard.writeText(member.code ?? "").then(() => toast.success("Code copié"), () => toast.error("Copie impossible"))}
                  >
                    <Copy className="size-4" />
                    Copier
                  </Button>
                </div>
                <p className="text-caption text-foreground-muted">Nouveau code automatique le {formatDate(member.next_rotation_at, false)}</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" disabled={sendCode.isPending} onClick={() => run(() => sendCode.mutateAsync(userId), `Code envoyé à ${member.email}`, "Impossible d'envoyer le code.")}>
                    <Send className="size-4" />
                    Envoyer par e-mail
                  </Button>
                  <Button type="button" variant="secondary" size="sm" disabled={rotate.isPending} onClick={confirmRotate}>
                    <RefreshCw className="size-4" />
                    Nouveau code
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-body-sm text-foreground-muted">Pas de code tant que l'accès du membre est suspendu.</p>
            )}
          </SectionCard>

          <SectionCard title="Limite d'appareils" icon={Laptop} description="Combien de navigateurs ce membre peut connecter avec son code.">
            {active && member.max_devices != null ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    aria-label="Diminuer la limite"
                    disabled={updateMax.isPending || member.max_devices <= Math.max(1, connected.length)}
                    onClick={() => run(() => updateMax.mutateAsync({ userId, max: (member.max_devices ?? 1) - 1 }), "Limite mise à jour", "Impossible de modifier la limite.")}
                  >
                    <Minus className="size-4" />
                  </Button>
                  <span className="min-w-20 text-center text-h3 text-primary">{member.max_devices}</span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    aria-label="Augmenter la limite"
                    disabled={updateMax.isPending || member.max_devices >= 20}
                    onClick={() => run(() => updateMax.mutateAsync({ userId, max: (member.max_devices ?? 1) + 1 }), "Limite mise à jour", "Impossible de modifier la limite.")}
                  >
                    <Plus className="size-4" />
                  </Button>
                </div>
                <div className="h-2 rounded-full bg-background-subtle">
                  <div
                    className={cn("h-full rounded-full", connected.length >= member.max_devices ? "bg-warning" : "bg-primary")}
                    style={{ width: `${Math.min(100, (connected.length / member.max_devices) * 100)}%` }}
                  />
                </div>
                <p className="text-caption text-foreground-muted">
                  {connected.length} navigateur{connected.length > 1 ? "s" : ""} connecté{connected.length > 1 ? "s" : ""} sur {member.max_devices} autorisé{member.max_devices > 1 ? "s" : ""}. Entre 1 et 20, jamais en dessous du nombre déjà connecté.
                </p>
              </div>
            ) : (
              <p className="text-body-sm text-foreground-muted">Disponible quand l'accès du membre est actif.</p>
            )}
          </SectionCard>
        </div>

        <SectionCard title="Navigateurs connectés" icon={ShieldCheck} description="L'état des appareils uniquement : jamais les sites visités.">
          {connected.length === 0 ? (
            <EmptyState
              icon={<Laptop className="size-7 text-primary" />}
              title="Aucun navigateur connecté"
              description="Envoyez son code au membre : il le saisit dans l'extension Chrome Entreprise."
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {connected.map((device) => {
                const recent = now - new Date(device.last_seen_at ?? device.connected_at).getTime() < WEEK;
                return (
                  <li key={device.id} className="flex flex-col gap-3 rounded-xl border border-border-subtle p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-primary">
                        <Laptop className="size-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-body-sm font-semibold text-foreground" title={device.user_agent ?? undefined}>
                          {describeUserAgent(device.user_agent) ?? device.label ?? "Navigateur"}
                        </p>
                        <p className="text-caption text-foreground-muted">
                          Connecté le {formatDate(device.connected_at)} · dernière activité {formatDate(device.last_seen_at)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 self-end sm:self-auto">
                      <StatusPill tone={recent ? "success" : "neutral"}>{recent ? "Actif" : "Inactif"}</StatusPill>
                      <Button type="button" variant="ghost" size="sm" onClick={() => confirmRevoke(device.id, device.label)}>
                        <Unplug className="size-4" />
                        Déconnecter
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {history.length > 0 ? (
            <div className="mt-2 flex flex-col gap-2">
              <p className="text-label text-foreground-secondary">Déconnectés</p>
              <ul className="divide-y divide-border-subtle">
                {history.map((device) => (
                  <li key={device.id} className="flex items-center justify-between gap-3 py-2 text-body-sm">
                    <span className="truncate text-foreground-secondary">{device.label ?? "Navigateur"}</span>
                    <span className="shrink-0 text-caption text-foreground-muted">
                      {formatDate(device.connected_at, false)} → {formatDate(device.revoked_at, false)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </SectionCard>

        <SectionCard title="Accès à l'entreprise">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-body-sm text-foreground-secondary">
              {active ? "Le membre reçoit ses alertes et peut connecter ses navigateurs." : "L'accès est suspendu : ni console, ni alertes, ni nouveau navigateur."}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant={active ? "secondary" : "primary"} size="sm" onClick={confirmStatus}>
                {active ? <Ban className="size-4" /> : <RotateCcw className="size-4" />}
                {active ? "Suspendre" : "Réactiver"}
              </Button>
              <Button type="button" variant="danger" size="sm" onClick={confirmRemove}>
                <UserMinus className="size-4" />
                Retirer
              </Button>
            </div>
          </div>
        </SectionCard>
      </div>
    </>
  );
}
