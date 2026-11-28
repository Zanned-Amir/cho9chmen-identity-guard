import { useMemo, type ReactNode } from "react";
import { AbilityProvider as CaslAbilityProvider, useAbility } from "@casl/react";
import { buildAbilityFor, type AppAbility } from "./ability";
import { useAuthStore } from "./store";

export { Can } from "@casl/react";

export function useAppAbility() {
  return useAbility<AppAbility>();
}

export function AbilityProvider({ children }: { children: ReactNode }) {
  const me = useAuthStore((state) => state.me);
  const ability = useMemo(() => buildAbilityFor(me), [me]);

  return <CaslAbilityProvider value={ability}>{children}</CaslAbilityProvider>;
}
