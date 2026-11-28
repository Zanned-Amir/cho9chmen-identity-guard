// app/lib/queryClient.ts
import { QueryClient } from "@tanstack/react-query";

/** A client with the app's defaults. */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5, // 5 min
        retry: 1,
      },
    },
  });
}

/** The browser's single client. Never used for a server render: see
 * Providers. */
export const queryClient = createQueryClient();
