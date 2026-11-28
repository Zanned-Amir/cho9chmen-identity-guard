import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';
import { registerCompanyPushDevice, unregisterCompanyPushDevice } from '@/features/guard/api';
import { readEnrollmentCode, useSettingsStore } from '@/features/settings/store';
import { resolveLanguage, t } from '@/shared/i18n';
import type { GuardVerdict } from '@/shared/types';
import { useNotificationsStore } from './store';

// The backend sends company notices on channel "default" (integrations/push/service/expo-push.service.ts).
const COMPANY_CHANNEL = 'default';
const PROTECTION_CHANNEL = 'protection';

const isExpoGo = Constants.executionEnvironment === 'storeClient';

const currentLanguage = () => resolveLanguage(useSettingsStore.getState().language);

/** Foreground notices show as a banner; the block screen itself never needs one. */
export async function setupNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    const language = currentLanguage();
    await Notifications.setNotificationChannelAsync(PROTECTION_CHANNEL, {
      name: t(language, 'notif_channel_protection'),
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: '#E5484D',
    });
    await Notifications.setNotificationChannelAsync(COMPANY_CHANNEL, {
      name: t(language, 'notif_channel_company'),
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  await scheduleWeeklySummary();
}

export async function ensureNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

// ---------------------------------------------------------------- protection alerts (on the device only)

/** The coming Sunday (local date): the week a block or warning belongs to. */
export function weekKey(date = new Date()): string {
  const sunday = new Date(date);
  sunday.setDate(date.getDate() + ((7 - date.getDay()) % 7));
  return `${sunday.getFullYear()}-${String(sunday.getMonth() + 1).padStart(2, '0')}-${String(sunday.getDate()).padStart(2, '0')}`;
}

/**
 * Called once per fresh verdict on a credential page. Counts it for the weekly summary and,
 * if the user already left the app (back to WhatsApp while the check ran), tells them it was fake.
 */
export async function recordProtectionVerdict(verdict: GuardVerdict) {
  if (verdict.action === 'allow') return;
  const store = useNotificationsStore.getState();
  store.countProtectionEvent(weekKey(), verdict.action === 'block' ? 'block' : 'warn');
  if (!store.protectionAlerts) return;

  if (verdict.action === 'block' && AppState.currentState !== 'active') {
    const language = currentLanguage();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: t(language, 'notif_blocked_title'),
        body: verdict.impersonated_brand
          ? t(language, 'notif_blocked_body_brand', { brand: verdict.impersonated_brand })
          : t(language, 'notif_blocked_body'),
        data: { kind: 'protection_block' },
      },
      trigger: Platform.OS === 'android' ? { channelId: PROTECTION_CHANNEL } : null,
    }).catch(() => undefined);
  }
  await scheduleWeeklySummary();
}

/** One-shot notice for Sunday 18:00 with this week's counts; rescheduled whenever they change. */
export async function scheduleWeeklySummary() {
  const store = useNotificationsStore.getState();
  if (store.summaryId) {
    await Notifications.cancelScheduledNotificationAsync(store.summaryId).catch(() => undefined);
    store.setNotificationSettings({ summaryId: null });
  }
  const counts = store.weeks[weekKey()];
  if (!store.protectionAlerts || !counts || counts.blocks + counts.warnings === 0) return;

  const at = new Date();
  at.setDate(at.getDate() + ((7 - at.getDay()) % 7));
  at.setHours(18, 0, 0, 0);
  if (at.getTime() <= Date.now()) return; // Sunday evening already passed: next week starts fresh.

  const language = currentLanguage();
  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: t(language, 'notif_weekly_title'),
      body: t(language, 'notif_weekly_body', { blocks: String(counts.blocks), warnings: String(counts.warnings) }),
      data: { kind: 'weekly_summary' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: at,
      ...(Platform.OS === 'android' ? { channelId: PROTECTION_CHANNEL } : {}),
    },
  }).catch(() => null);
  store.setNotificationSettings({ summaryId: id });
}

// ---------------------------------------------------------------- company notices (push)

export type CompanyPushResult = 'registered' | 'permission_denied' | 'unavailable';

/** Expo push needs a development build and an EAS project id (`eas init`); Expo Go can't receive it. */
async function getPushToken(): Promise<string | null> {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (isExpoGo || !projectId) return null;
  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return null;
  }
}

export async function registerCompanyNotices(): Promise<CompanyPushResult> {
  const code = await readEnrollmentCode();
  const store = useNotificationsStore.getState();
  if (!code || !store.companyNotices) return 'unavailable';
  if (!(await ensureNotificationPermission())) return 'permission_denied';
  const token = await getPushToken();
  if (!token) return 'unavailable';
  try {
    await registerCompanyPushDevice(useSettingsStore.getState().apiBase, code, token, currentLanguage());
    store.setNotificationSettings({ companyPushToken: token });
    return 'registered';
  } catch {
    return 'unavailable';
  }
}

export async function unregisterCompanyNotices() {
  const { companyPushToken, setNotificationSettings } = useNotificationsStore.getState();
  if (!companyPushToken) return;
  await unregisterCompanyPushDevice(useSettingsStore.getState().apiBase, companyPushToken).catch(() => undefined);
  setNotificationSettings({ companyPushToken: null });
}
