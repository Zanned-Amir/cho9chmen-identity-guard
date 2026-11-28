import { toast } from "sonner";

/** Copies, and confirms only once the browser has accepted it. */
export async function copyToClipboard(text: string, successMessage: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(successMessage);
    return true;
  } catch {
    toast.error("Impossible de copier. Sélectionnez le texte et copiez-le manuellement.");
    return false;
  }
}
