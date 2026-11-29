import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Ban, Eye, RotateCcw, Send, UserMinus, UserPlus } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { z } from "zod";
import { SectionCard } from "@/components/common/SectionCard";
import { Avatar, Button, Input, Spinner, StatusPill } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { FormField } from "@/features/backoffice/components/FormField";
import { DropdownActionMenu } from "@/features/backoffice/components/DropDownActionsMenu";
import type { OrganizationMember } from "@/features/org/api";
import {
  useInviteOrganizationMember,
  useOrganizationMembers,
  useRemoveMember,
  useSendEnrollmentCode,
  useSetMemberStatus,
} from "@/features/org/hooks";
import { useOrgStore } from "@/features/org/store";
import { MemberCodePanel } from "@/features/org/components/MemberCodePanel";
import { useMemberCodes } from "@/features/shield/hooks";
import { toastApiError } from "@/lib/api-error";
import { useModal } from "@/lib/context/ModalContext";

const inviteSchema = z.object({ email: z.email("Adresse e-mail invalide.") });

/** People who can manage the company's protection settings. */
export default function OrgMembersPage() {
  const navigate = useNavigate();
  const organizationId = useOrgStore((state) => state.organizationId);
  const { data, isLoading } = useOrganizationMembers(organizationId);
  const invite = useInviteOrganizationMember(organizationId);
  const sendCode = useSendEnrollmentCode(organizationId);
  const setStatus = useSetMemberStatus(organizationId);
  const remove = useRemoveMember(organizationId);
  const memberCodes = useMemberCodes(organizationId);
  const codeByUser = new Map((memberCodes.data ?? []).map((entry) => [entry.user_id, entry]));
  const { openConfirmModal } = useModal();
  const members = data?.data ?? [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<z.infer<typeof inviteSchema>>({ resolver: zodResolver(inviteSchema) });

  const onInvite = async ({ email }: { email: string }) => {
    try {
      await invite.mutateAsync(email);
      reset({ email: "" });
      toast.success("Invitation envoyée");
    } catch (error) {
      toastApiError(error, "Impossible d'envoyer l'invitation.");
    }
  };

  const onSendCode = async (userId?: number, email?: string) => {
    try {
      const { sent } = await sendCode.mutateAsync(userId);
      toast.success(email ? `Code personnel envoyé à ${email}` : `Code personnel envoyé à ${sent} membre${sent > 1 ? "s" : ""}`);
    } catch (error) {
      toastApiError(error, "Impossible d'envoyer le code d'inscription.");
    }
  };

  const label = (m: OrganizationMember) => m.user?.full_name || m.user?.email || "ce membre";

  const toggleAccess = (m: OrganizationMember) => {
    const suspend = m.status === "active";
    openConfirmModal({
      icon: suspend ? <Ban className="size-5" /> : <RotateCcw className="size-5" />,
      iconVariant: suspend ? "danger" : "warning",
      title: suspend ? `Suspendre l'accès de ${label(m)} ?` : `Réactiver l'accès de ${label(m)} ?`,
      description: suspend
        ? "Il ne peut plus ouvrir la console ni recevoir les alertes de l'entreprise, jusqu'à sa réactivation."
        : "Il retrouve l'accès à la console et aux alertes de l'entreprise.",
      confirmLabel: suspend ? "Suspendre" : "Réactiver",
      confirmVariant: suspend ? "danger" : "primary",
      onConfirm: async () => {
        try {
          await setStatus.mutateAsync({ userId: m.user_id, status: suspend ? "suspended" : "active" });
          toast.success(suspend ? "Accès suspendu" : "Accès réactivé");
        } catch (error) {
          toastApiError(error, "Impossible de modifier l'accès de ce membre.");
        }
      },
    });
  };

  const confirmRemove = (m: OrganizationMember) =>
    openConfirmModal({
      icon: <UserMinus className="size-5" />,
      iconVariant: "danger",
      title: `Retirer ${label(m)} de l'entreprise ?`,
      description: "Il perd l'accès à la console et aux alertes. Pour revenir, il faudra l'inviter à nouveau.",
      confirmLabel: "Retirer",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await remove.mutateAsync(m.user_id);
          toast.success("Membre retiré");
        } catch (error) {
          toastApiError(error, "Impossible de retirer ce membre.");
        }
      },
    });

  return (
    <>
      <AdminPageHeader title="Membres" subtitle="Les administrateurs qui gèrent la protection de l'entreprise." />
      <div className="flex max-w-3xl flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
        <SectionCard title="Inviter un administrateur">
          <form onSubmit={handleSubmit(onInvite)} className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <FormField label="E-mail" error={errors.email?.message} className="flex-1">
              <Input type="email" placeholder="it@ma-societe.tn" {...register("email")} error={!!errors.email} />
            </FormField>
            <Button type="submit" className="sm:mt-7" disabled={!isDirty || invite.isPending}>
              <UserPlus className="size-4" />
              Inviter
            </Button>
          </form>
        </SectionCard>

        <SectionCard
          title="Membres actuels"
          description="Chaque membre a son propre code pour connecter l'extension Chrome Entreprise. Il change automatiquement chaque semaine et lui est envoyé par e-mail ; il apparaît aussi dans son application Android. Vous choisissez combien de navigateurs il peut connecter. La console montre les appareils connectés, jamais les sites visités."
          actions={
            members.length > 0 ? (
              <Button type="button" variant="secondary" onClick={() => onSendCode()} disabled={sendCode.isPending}>
                <Send className="size-4" />
                Envoyer le code à tous
              </Button>
            ) : undefined
          }
        >
          {isLoading ? (
            <div className="flex justify-center py-6">
              <Spinner />
            </div>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {members.map((member) => (
                <li key={member.id} className="py-3">
                  <div className="flex items-center justify-between gap-3">
                  <Link to={`/org/members/${member.user_id}`} className="group flex min-w-0 items-center gap-3 rounded-xl">
                    <Avatar name={member.user?.full_name || member.user?.email} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-body font-semibold text-foreground group-hover:text-primary group-hover:underline">
                        {member.user?.full_name ?? member.user?.email ?? "—"}
                      </p>
                      <p className="truncate text-body-sm text-foreground-secondary">{member.user?.email}</p>
                    </div>
                  </Link>
                  <div className="flex items-center gap-2">
                    <span className="text-caption text-foreground-muted">{member.role?.label ?? member.role?.name}</span>
                    <StatusPill tone={member.status === "active" ? "success" : member.status === "suspended" ? "error" : "neutral"}>
                      {member.status === "active" ? "Actif" : member.status === "suspended" ? "Suspendu" : member.status}
                    </StatusPill>
                    <DropdownActionMenu
                      actions={[
                        { label: "Voir le détail", icon: <Eye className="size-4" />, onClick: () => navigate(`/org/members/${member.user_id}`) },
                        ...(member.status === "active"
                          ? [{ label: "Envoyer son code par e-mail", icon: <Send className="size-4" />, onClick: () => onSendCode(member.user_id, member.user?.email) }]
                          : []),
                        member.status === "active"
                          ? { label: "Suspendre l'accès", icon: <Ban className="size-4" />, destructive: true, onClick: () => toggleAccess(member) }
                          : { label: "Réactiver l'accès", icon: <RotateCcw className="size-4" />, onClick: () => toggleAccess(member) },
                        { label: "Retirer de l'entreprise", icon: <UserMinus className="size-4" />, destructive: true, onClick: () => confirmRemove(member) },
                      ]}
                    />
                  </div>
                  </div>
                  {member.status === "active" && codeByUser.get(member.user_id) ? (
                    <MemberCodePanel orgId={organizationId} entry={codeByUser.get(member.user_id)!} />
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </>
  );
}
