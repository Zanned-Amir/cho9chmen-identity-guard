import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Counts only (no domain, no URL, no time of day): enough for the weekly summary, nothing more. */
interface WeekCounts {
  blocks: number;
  warnings: number;
}

interface NotificationsState {
  protectionAlerts: boolean;
  companyNotices: boolean;
  /** Push token registered with the company, so it can be removed on leave or opt-out. */
  companyPushToken: string | null;
  weeks: Record<string, WeekCounts>;
  summaryId: string | null;
  setNotificationSettings: (patch: Partial<Omit<NotificationsState, 'setNotificationSettings' | 'countProtectionEvent'>>) => void;
  countProtectionEvent: (week: string, kind: 'block' | 'warn') => WeekCounts;
}

export const useNotificationsStore = create<NotificationsState>()(
  persist(
    (set, get) => ({
      protectionAlerts: true,
      companyNotices: true,
      companyPushToken: null,
      weeks: {},
      summaryId: null,
      setNotificationSettings: (patch) => set(patch),
      countProtectionEvent: (week, kind) => {
        const current = get().weeks[week] ?? { blocks: 0, warnings: 0 };
        const next = kind === 'block' ? { ...current, blocks: current.blocks + 1 } : { ...current, warnings: current.warnings + 1 };
        // Keep the last 8 weeks only.
        const weeks = Object.fromEntries(
          Object.entries({ ...get().weeks, [week]: next })
            .sort(([a], [b]) => b.localeCompare(a))
            .slice(0, 8),
        );
        set({ weeks });
        return next;
      },
    }),
    { name: 'cho9chmen-notifications', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
