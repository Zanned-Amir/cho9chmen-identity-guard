import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { LanguageSetting } from '@/shared/types';

// Non-sensitive preferences only (AsyncStorage). The company code lives in expo-secure-store.
interface SettingsState {
  language: LanguageSetting;
  apiBase: string;
  demoServer: string;
  organizationName: string | null;
  companyDomains: string[];
  onboardingDone: boolean;
  setSettings: (patch: Partial<Omit<SettingsState, 'setSettings'>>) => void;
}

/** Android emulator's address for the host computer; on a phone, set the computer's LAN IP in Settings. */
const DEFAULT_API = 'http://10.0.2.2:3000/api';

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      language: 'aeb-Latn',
      apiBase: DEFAULT_API,
      demoServer: '',
      organizationName: null,
      companyDomains: [],
      onboardingDone: false,
      setSettings: (patch) => set(patch),
    }),
    { name: 'cho9chmen-settings', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

const ENROLLMENT_KEY = 'cho9chmen.enrollment-code';
// SecureStore is native-only: on web (preview) there is simply no company code.
export const readEnrollmentCode = () => SecureStore.getItemAsync(ENROLLMENT_KEY).catch(() => null);
export const saveEnrollmentCode = (code: string | null) =>
  code ? SecureStore.setItemAsync(ENROLLMENT_KEY, code) : SecureStore.deleteItemAsync(ENROLLMENT_KEY);

/** Persisted settings load asynchronously; screens that redirect on them wait for this. */
export function useSettingsHydrated() {
  const [hydrated, setHydrated] = useState(useSettingsStore.persist.hasHydrated());
  useEffect(() => useSettingsStore.persist.onFinishHydration(() => setHydrated(true)), []);
  return hydrated;
}
