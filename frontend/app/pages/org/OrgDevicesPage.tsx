import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Eye, KeyRound, Laptop, Minus, Plus, RefreshCw, Send, Smartphone, Unplug } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { SectionCard } from "@/components/common/SectionCard";
import { Button, SearchField, SegmentedControl, Spinner, StatusPill } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { DataTable, type Column } from "@/features/backoffice/components/DataTable";
import { DropdownActionMenu } from "@/features/backoffice/components/DropDownActionsMenu";
import { useSendEnrollmentCode } from "@/features/org/hooks";
import { useOrgStore } from "@/features/org/store";
import type { MemberCode } from "@/features/shield/api";
import { useMemberCodeActions, useMemberCodes, useOrganizationPushDevices } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";
import { describeUserAgent } from "@/lib/user-agent";
import { useModal } from "@/lib/context/ModalContext";

const DAY = 24 * 60 * 60 * 1000;
const INACTIVE_AFTER = 7 * DAY;

type DeviceRow = MemberCode["devices"][number] & { member: MemberCode };

const STATUS_OPTIONS = [
  { value: "", label: "Tous" },
  { value: "active", label: "Actifs" },
  { value: "inactive", label: "Inactifs +7 j" },
];

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—";

const lastActivity = (row: DeviceRow) => new Date(row.last_seen_at ?? row.connected_at).getTime();
const isActive = (row: DeviceRow) => Date.now() - lastActivity(row) < INACTIVE_AFTER;

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-2xl border border-border-subtle bg-background p-4">
      <p className="text-h4 text-primary">{value}</p>
      <p className="text-body-sm text-foreground-secondary">{label}</p>
    </div>
  );
}

/** Browsers connected with members' personal codes. Device status only: no URLs, no per-user verdicts. */
export default function OrgDevicesPage() {
  const navigate = useNavigate();
  const organizationId = useOrgStore((state) => state.organizationId);
  const { data: members = [], isLoading } = useMemberCodes(organizationId);
  const push = useOrganizationPushDevices(organizationId);
  const { updateMax, rotate, revoke } = useMemberCodeActions(organizationId);
  const sendCode = useSendEnrollmentCode(organizationId);
  const { openConfirmModal } = useModal();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");

  const devices = useMemo<DeviceRow[]>(
    () => members.flatMap((member) => member.devices.map((device) => ({ ...device, member }))),
    [members],
  );
  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return devices
      .filter((row) => (status === "active" ? isActive(row) : status === "inactive" ? !isActive(row) : true))
      .filter(
        (row) =>
          !term ||
          [row.label, row.member.email, row.member.full_name].some((v) => v?.toLowerCase().includes(term)),
      )
      .sort((a, b) => lastActivity(b) - lastActivity(a));
  }, [devices, search, status]);

  const withoutDevice = members.filter((m) => m.devices.length === 0);
  const atLimit = members.filter((m) => m.devices.length >= m.max_devices).length;

  const onSendCode = async (member: MemberCode) => {
    try {
      await sendCode.mutateAsync(member.user_id);
      toast.success(`Code envoyé à ${member.email}`);
    } catch (error) {
      toastApiError(error, "Impossible d'envoyer le code.");
    }
  };

  const onSendToMissing = async () => {
    try {
      for (const member of withoutDevice) await sendCode.mutateAsync(member.user_id);
      toast.success(`Code envoyé à ${withoutDevice.length} membre${withoutDevice.length > 1 ? "s" : ""}`);
    } catch (error) {
      toastApiError(error, "Impossible d'envoyer les codes.");
    }
  };

  const changeMax = async (member: MemberCode, next: number) => {
    try {
      await updateMax.mutateAsync({ userId: member.user_id, max: next });
      toast.success(`Limite de ${member.email} : ${next} appareil${next > 1 ? "s" : ""}`);
    } catch (error) {
      toastApiError(error, "Impossible de modifier la limite.");
    }
  };

  const confirmRevoke = (row: DeviceRow) =>
    openConfirmModal({
      icon: <Unplug className="size-5" />,
      iconVariant: "danger",
      title: `Déconnecter « ${row.label ?? "ce navigateur"} » ?`,
      description: `Ce navigateur de ${row.member.email} ne sera plus relié à l'entreprise. Il pourra être reconnecté avec le code personnel du membre.`,
      confirmLabel: "Déconnecter",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await revoke.mutateAsync(row.id);
          toast.success("Navigateur déconnecté");
        } catch (error) {
          toastApiError(error, "Impossible de déconnecter ce navigateur.");
        }
      },
    });

  const confirmRotate = (member: MemberCode) =>
    openConfirmModal({
      icon: <RefreshCw className="size-5" />,
      iconVariant: "warning",
      title: `Nouveau code pour ${member.email} ?`,
      description:
        "L'ancien code ne pourra plus connecter de navigateur (utile si le code a été partagé). Les navigateurs déjà connectés restent protégés. Le nouveau code part par e-mail.",
      confirmLabel: "Générer",
      onConfirm: async () => {
        try {
          await rotate.mutateAsync(member.user_id);
          toast.success("Nouveau code envoyé");
        } catch (error) {
          toastApiError(error, "Impossible de générer un nouveau code.");
        }
      },
    });

  const columns: Column<DeviceRow>[] = [
    {
      key: "device",
      header: "Navigateur",
      width: "24%",
      render: (row) => (
        <div className="flex items-center gap-2">
          <Laptop className="size-4 shrink-0 text-foreground-secondary" />
          <span className="text-body-sm font-semibold text-foreground" title={row.user_agent ?? undefined}>
            {describeUserAgent(row.user_agent) ?? row.label ?? "Navigateur"}
          </span>
        </div>
      ),
    },
    {
      key: "member",
      header: "Membre",
      width: "28%",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-body-sm text-foreground">{row.member.full_name ?? row.member.email}</p>
          {row.member.full_name ? (
            <p className="truncate text-caption text-foreground-muted">{row.member.email}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "usage",
      header: "Appareils",
      width: "12%",
      render: (row) => (
        <span className="text-body-sm text-foreground-secondary">
          {row.member.devices.length} / {row.member.max_devices}
        </span>
      ),
    },
    {
      key: "connected",
      header: "Connecté le",
      width: "16%",
      render: (row) => <span className="text-body-sm text-foreground-secondary">{formatDate(row.connected_at)}</span>,
    },
    {
      key: "status",
      header: "Dernière activité",
      width: "20%",
      render: (row) => (
        <div className="flex flex-col items-start gap-1">
          <StatusPill tone={isActive(row) ? "success" : "neutral"}>{isActive(row) ? "Actif" : "Inactif"}</StatusPill>
          <span className="text-caption text-foreground-muted">{formatDate(row.last_seen_at)}</span>
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminPageHeader
        title="Appareils"
        subtitle="Les navigateurs connectés avec le code personnel de chaque membre. La console montre l'état des appareils, jamais les sites visités."
      />
      <div className="flex flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat value={devices.length} label="navigateurs connectés" />
          <Stat value={devices.filter(isActive).length} label="actifs ces 7 derniers jours" />
          <Stat value={`${atLimit} / ${members.length}`} label="membres à leur limite" />
          <Stat value={push.data?.devices ?? "—"} label="téléphones qui reçoivent les alertes" />
        </div>

        <SectionCard title="Navigateurs connectés">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchField
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un membre ou un navigateur…"
              className="max-w-sm"
            />
            <SegmentedControl options={STATUS_OPTIONS} value={status} onChange={setStatus} />
          </div>
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Spinner />
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<Laptop className="size-7 text-primary" />}
              title={devices.length === 0 ? "Aucun navigateur connecté" : "Aucun résultat"}
              description={
                devices.length === 0
                  ? "Envoyez à chaque membre son code personnel : il le saisit dans l'extension Chrome Entreprise et son navigateur apparaît ici."
                  : "Aucun navigateur ne correspond à cette recherche ou à ce filtre."
              }
            />
          ) : (
            <DataTable
              columns={columns}
              data={rows}
              getRowId={(row) => String(row.id)}
              selectable={false}
              pageSize={25}
              onRowClick={(row) => navigate(`/org/members/${row.member.user_id}`)}
              actions={(row) => (
                <DropdownActionMenu
                  actions={[
                    {
                      label: "Autoriser 1 appareil de plus",
                      icon: <Plus className="size-4" />,
                      onClick: () => changeMax(row.member, Math.min(20, row.member.max_devices + 1)),
                    },
                    ...(row.member.max_devices > Math.max(1, row.member.devices.length)
                      ? [
                          {
                            label: "Autoriser 1 appareil de moins",
                            icon: <Minus className="size-4" />,
                            onClick: () => changeMax(row.member, row.member.max_devices - 1),
                          },
                        ]
                      : []),
                    { label: "Voir le membre", icon: <Eye className="size-4" />, onClick: () => navigate(`/org/members/${row.member.user_id}`) },
                    { label: "Renvoyer son code par e-mail", icon: <Send className="size-4" />, onClick: () => onSendCode(row.member) },
                    { label: "Générer un nouveau code", icon: <KeyRound className="size-4" />, onClick: () => confirmRotate(row.member) },
                    { label: "Déconnecter ce navigateur", icon: <Unplug className="size-4" />, destructive: true, onClick: () => confirmRevoke(row) },
                  ]}
                />
              )}
            />
          )}
        </SectionCard>

        {withoutDevice.length > 0 ? (
          <SectionCard
            title="Membres sans navigateur protégé"
            description="Ils n'ont encore connecté aucun navigateur avec leur code."
            actions={
              <Button type="button" variant="secondary" onClick={onSendToMissing} disabled={sendCode.isPending}>
                <Send className="size-4" />
                Leur envoyer le code
              </Button>
            }
          >
            <ul className="divide-y divide-border-subtle">
              {withoutDevice.map((member) => (
                <li key={member.user_id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-body-sm font-semibold text-foreground">{member.full_name ?? member.email}</p>
                    <p className="truncate text-caption text-foreground-muted">
                      {member.email} · limite {member.max_devices} appareil{member.max_devices > 1 ? "s" : ""}
                    </p>
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => onSendCode(member)} disabled={sendCode.isPending}>
                    <Send className="size-4" />
                    Envoyer
                  </Button>
                </li>
              ))}
            </ul>
          </SectionCard>
        ) : null}

        <p className="flex items-center gap-2 text-caption text-foreground-muted">
          <Smartphone className="size-4" />
          Les codes changent automatiquement chaque semaine ; les navigateurs connectés restent protégés.
        </p>
      </div>
    </>
  );
}
