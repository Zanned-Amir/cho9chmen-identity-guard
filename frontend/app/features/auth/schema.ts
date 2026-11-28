import { z } from "zod";
import { PHONE_TN_MESSAGE, PHONE_TN_PATTERN } from "@/lib/validation";

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, "L'adresse e-mail est requise.")
    .email("Veuillez saisir une adresse e-mail valide."),
  password: z.string().min(8, "Minimum 8 caractères."),
  remember: z.boolean().optional(),
});

export const registerSchema = z
  .object({
    full_name: z
      .string()
      .min(1, "Le nom complet est requis.")
      .max(100, "100 caractères maximum."),
    email: z
      .string()
      .min(1, "L'adresse e-mail est requise.")
      .email("Veuillez saisir une adresse e-mail valide."),
    password: z.string().min(8, "Minimum 8 caractères."),
    // Optional — PhoneInput hands back "" or a full "+216XXXXXXXX", so "" skips the pattern check.
    phone_number: z.string().optional(),
    acceptTerms: z.boolean().refine((value) => value === true, {
      message:
        "Vous devez accepter les conditions générales et la politique de confidentialité.",
    }),
  })
  .refine(
    (values) => !values.phone_number || PHONE_TN_PATTERN.test(values.phone_number),
    { message: PHONE_TN_MESSAGE, path: ["phone_number"] },
  );

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, "L'adresse e-mail est requise.")
    .email("Veuillez saisir une adresse e-mail valide."),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Minimum 8 caractères."),
    confirmPassword: z.string().min(8, "Minimum 8 caractères."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Les deux mots de passe doivent correspondre.",
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
