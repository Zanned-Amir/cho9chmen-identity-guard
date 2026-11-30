import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { create } from 'zustand';

/** The live service; a local backend can be used with EXPO_PUBLIC_API_URL=http://<IP>:3000/api. */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://api.cho9chmen.tech/api';

// Tokens and the chosen company live in SecureStore only (never AsyncStorage).
const KEYS = {
  access: 'cho9chmen.access-token',
  refresh: 'cho9chmen.refresh-token',
  org: 'cho9chmen.organization',
} as const;

// SecureStore is native-only: the web preview keeps the session in memory and forgets it on reload.
const memory = new Map<string, string>();
const store =
  Platform.OS === 'web'
    ? {
        get: async (key: string) => memory.get(key) ?? null,
        set: async (key: string, value: string) => void memory.set(key, value),
        remove: async (key: string) => void memory.delete(key),
      }
    : {
        get: (key: string) => SecureStore.getItemAsync(key).catch(() => null),
        set: (key: string, value: string) => SecureStore.setItemAsync(key, value),
        remove: (key: string) => SecureStore.deleteItemAsync(key),
      };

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
    const [accessToken, refreshToken, org] = await Promise.all([store.get(KEYS.access), store.get(KEYS.refresh), store.get(KEYS.org)]);
    set({
      accessToken,
      refreshToken,
      organization: org ? (JSON.parse(org) as SelectedOrganization) : null,
      status: accessToken ? 'signedIn' : 'signedOut',
    });
  },
  signIn: async (accessToken, refreshToken) => {
    await store.set(KEYS.access, accessToken);
    await store.set(KEYS.refresh, refreshToken);
    set({ accessToken, refreshToken, status: 'signedIn' });
  },
  setTokens: async (accessToken, refreshToken) => {
    await store.set(KEYS.access, accessToken);
    if (refreshToken) await store.set(KEYS.refresh, refreshToken);
    set((state) => ({ accessToken, refreshToken: refreshToken ?? state.refreshToken }));
  },
  selectOrganization: async (organization) => {
    await store.set(KEYS.org, JSON.stringify(organization));
    set({ organization });
  },
  signOut: async () => {
    await Promise.all(Object.values(KEYS).map((key) => store.remove(key).catch(() => undefined)));
    set({ accessToken: null, refreshToken: null, organization: null, status: 'signedOut' });
  },
}));
