import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

/** The live service; a local backend can be used with EXPO_PUBLIC_API_URL=http://<IP>:3000/api. */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://api.cho9chmen.tech/api';

// Tokens and the chosen company live in SecureStore only (never AsyncStorage).
const KEYS = {
  access: 'cho9chmen.access-token',
  refresh: 'cho9chmen.refresh-token',
  org: 'cho9chmen.organization',
} as const;

export interface SelectedOrganization {
  id: number;
  name: string;
}

interface SessionState {
  status: 'loading' | 'signedOut' | 'signedIn';
  accessToken: string | null;
  refreshToken: string | null;
  organization: SelectedOrganization | null;
  hydrate: () => Promise<void>;
  signIn: (accessToken: string, refreshToken: string) => Promise<void>;
  setTokens: (accessToken: string, refreshToken?: string) => Promise<void>;
  selectOrganization: (organization: SelectedOrganization) => Promise<void>;
  signOut: () => Promise<void>;
}

export const useSession = create<SessionState>()((set) => ({
  status: 'loading',
  accessToken: null,
  refreshToken: null,
  organization: null,
  hydrate: async () => {
    // SecureStore is native-only: in a web preview there is simply no stored session.
    const read = (key: string) => SecureStore.getItemAsync(key).catch(() => null);
    const [accessToken, refreshToken, org] = await Promise.all([read(KEYS.access), read(KEYS.refresh), read(KEYS.org)]);
    set({
      accessToken,
      refreshToken,
      organization: org ? (JSON.parse(org) as SelectedOrganization) : null,
      status: accessToken ? 'signedIn' : 'signedOut',
    });
  },
  signIn: async (accessToken, refreshToken) => {
    await SecureStore.setItemAsync(KEYS.access, accessToken);
    await SecureStore.setItemAsync(KEYS.refresh, refreshToken);
    set({ accessToken, refreshToken, status: 'signedIn' });
  },
  setTokens: async (accessToken, refreshToken) => {
    await SecureStore.setItemAsync(KEYS.access, accessToken);
    if (refreshToken) await SecureStore.setItemAsync(KEYS.refresh, refreshToken);
    set((state) => ({ accessToken, refreshToken: refreshToken ?? state.refreshToken }));
  },
  selectOrganization: async (organization) => {
    await SecureStore.setItemAsync(KEYS.org, JSON.stringify(organization));
    set({ organization });
  },
  signOut: async () => {
    await Promise.all(Object.values(KEYS).map((key) => SecureStore.deleteItemAsync(key)));
    set({ accessToken: null, refreshToken: null, organization: null, status: 'signedOut' });
  },
}));
