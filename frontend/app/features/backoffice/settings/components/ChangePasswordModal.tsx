import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button, Input } from "@/components/ui";
import { PasswordRequirementsChecklist } from "@/components/common/PasswordRequirementsChecklist";
import { FormField } from "@/features/backoffice/components/FormField";
import { useChangePassword } from "@/features/auth/hooks";
import { usePublicStoreConfig } from "@/features/config/hooks";
import { zodResolver } from "@hookform/resolvers/zod";
import { changePasswordSchema, type ChangePasswordFormValues } from "../schema";

interface ChangePasswordModalProps {
  onClose: () => void;
}

export function ChangePasswordModal({ onClose }: ChangePasswordModalProps) {
  const changePassword = useChangePassword();
  const { data: publicConfig } = usePublicStoreConfig();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    // Mirrors the DTO — see features/backoffice/settings/schema.ts.
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current_password: "", new_password: "", confirm_password: "" },
  });

  const newPassword = watch("new_password");

  const onSubmit = async (values: ChangePasswordFormValues) => {
    if (values.new_password !== values.confirm_password) {
      toast.error("Les mots de passe ne correspondent pas.");
      return;
    }
    try {
      await changePassword.mutateAsync({
        current_password: values.current_password,
        new_password: values.new_password,
      });
      toast.success("Mot de passe modifié");
      onClose();
    } catch (error) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? "Impossible de modifier le mot de passe.";
      toast.error(message);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      <p className="text-h4 text-foreground">Changer le mot de passe</p>

      <FormField label="Mot de passe actuel" required error={errors.current_password?.message}>
        <Input
          type="password"
          {...register("current_password", { required: "Requis." })}
        />
      </FormField>

      <FormField label="Nouveau mot de passe" required error={errors.new_password?.message}>
        <Input
          type="password"
          placeholder="Saisissez un nouveau mot de passe"
          {...register("new_password", { required: "Requis.", minLength: 8 })}
        />
        {publicConfig?.backoffice_password_policy && (
          <PasswordRequirementsChecklist
            password={newPassword || ""}
            policy={publicConfig.backoffice_password_policy}
            className="mt-1.5"
          />
        )}
      </FormField>

      <FormField label="Confirmer le mot de passe" required error={errors.confirm_password?.message}>
        <Input
          type="password"
          placeholder="Confirmez le mot de passe"
          {...register("confirm_password", { required: "Requis." })}
        />
      </FormField>

      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" disabled={changePassword.isPending}>
          {changePassword.isPending ? "Modification..." : "Changer le mot de passe"}
        </Button>
      </div>
    </form>
  );
}
