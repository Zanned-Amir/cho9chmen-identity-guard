import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useSettingsHydrated } from '@/features/settings/store';
import { registerCompanyNotices, setupNotifications } from './notifications';
import { useNotificationsStore } from './store';

/** Channels, the weekly summary and the company token are set once both persisted stores are loaded. */
export function NotificationsBootstrap() {
  const settingsReady = useSettingsHydrated();
  const [notificationsReady, setNotificationsReady] = useState(useNotificationsStore.persist.hasHydrated());

  useEffect(() => useNotificationsStore.persist.onFinishHydration(() => setNotificationsReady(true)), []);

  useEffect(() => {
    if (!settingsReady || !notificationsReady) return;
    void setupNotifications().then(() => {
      // Push tokens can rotate: refresh the company registration on every launch.
      if (useNotificationsStore.getState().companyPushToken) void registerCompanyNotices();
    });
  }, [settingsReady, notificationsReady]);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(() => router.navigate('/'));
    return () => subscription.remove();
  }, []);

  return null;
}
