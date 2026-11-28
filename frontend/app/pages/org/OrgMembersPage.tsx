import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { SectionCard } from "@/components/common/SectionCard";
import { Button, Input, Spinner, StatusPill } from "@/components/ui";
import { AdminPageHeader } from "@/features/backoffice/components/AdminPageHeader";
import { FormField } from "@/features/backoffice/components/FormField";
import { useInviteOrganizationMember, useOrganizationMembers } from "@/features/org/hooks";
import { useOrgStore } from "@/features/org/store";
import { toastApiError } from "@/lib/api-error";

const inviteSchema = z.object({ email: z.email("Adresse e-mail invalide.") });

/** People who can manage the company's protection settings. */
export default function OrgMembersPage() {
  const organizationId = useOrgStore((state) => state.organizationId);
  const { data, isLoading } = useOrganizationMembers(organizationId);
  const invite = useInviteOrganizationMember(organizationId);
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

        <SectionCard title="Membres actuels">
          {isLoading ? (
            <div className="flex justify-center py-6">
              <Spinner />
            </div>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {members.map((member) => (
                <li key={member.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-body font-semibold text-foreground">{member.user?.full_name ?? "—"}</p>
                    <p className="truncate text-body-sm text-foreground-secondary">{member.user?.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-caption text-foreground-muted">{member.role?.label ?? member.role?.name}</span>
                    <StatusPill tone={member.status === "active" ? "success" : "neutral"}>
                      {member.status === "active" ? "Actif" : member.status}
                    </StatusPill>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </>
  );
}
