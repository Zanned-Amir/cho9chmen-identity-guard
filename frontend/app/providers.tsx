import { useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { I18nextProvider } from "react-i18next";
import { Toaster } from "@/components/ui/sonner";
import i18n from "@/lib/i18n";
import { createQueryClient, queryClient } from "@/lib/queryClient";
import { ModalProvider } from "./lib/context/ModalContext";
import { AbilityProvider } from "./features/auth/AbilityContext";

const isDev = import.meta.env.DEV;

export function Providers({ children }: { children: React.ReactNode }) {
  // A fresh client for every server render. The module-level one would be
  // shared by every request the server handles, so data prefilled for one
  // visitor's page would sit in the next visitor's cache. The browser keeps
  // the single client the rest of the app imports.
  const [client] = useState(() =>
    typeof window === "undefined" ? createQueryClient() : queryClient,
  );

  return (
    <QueryClientProvider client={client}>
      <AbilityProvider>
        <ModalProvider>
          <I18nextProvider i18n={i18n}>{children}</I18nextProvider>

          <Toaster />

          {isDev && (
            <ReactQueryDevtools initialIsOpen={false} position="bottom" />
          )}
        </ModalProvider>
      </AbilityProvider>
    </QueryClientProvider>
  );
}
