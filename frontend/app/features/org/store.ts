import { create } from "zustand";
import { persist } from "zustand/middleware";

interface OrgSelectionState {
  /** The company the enterprise console acts on (a UI preference, not a secret). */
  organizationId: number | null;
  organizationName: string | null;
  selectOrganization: (id: number, name: string) => void;
  clearOrganization: () => void;
}

export const useOrgStore = create<OrgSelectionState>()(
  persist(
    (set) => ({
      organizationId: null,
      organizationName: null,
      selectOrganization: (organizationId, organizationName) => set({ organizationId, organizationName }),
      clearOrganization: () => set({ organizationId: null, organizationName: null }),
    }),
    { name: "cho9chmen-org" },
  ),
);
