import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { registerPushDevice, unregisterPushDevice } from '@/features/auth/api';

// The API sends on channel "default" (integrations/push/service/expo-push.service.ts).
const CHANNEL = 'default';
const TOKEN_KEY = 'cho9chmen.push-token';

export type PushSetup = 'registered' | 'permission_denied' | 'unavailable';

export async function setupNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Alertes Cho9chmen',
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: '#E5484D',
    });
  }
}

/** Expo push needs a real build (not Expo Go) and the EAS project id from app.json. */
async function getExpoPushToken(): Promise<string | null> {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (Constants.executionEnvironment === 'storeClient' || !projectId) return null;
  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return null;
  }
}

/** After sign-in and on every launch (tokens can rotate): this phone receives the member's alerts. */
export async function registerThisPhone(): Promise<PushSetup> {
  const permission = await Notifications.getPermissionsAsync();
  const granted = permission.granted || (permission.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
  if (!granted) return 'permission_denied';
  const token = await getExpoPushToken();
  if (!token) return 'unavailable';
  try {
    await registerPushDevice(token, Constants.deviceName ?? 'Android');
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    return 'registered';
  } catch {
    return 'unavailable';
  }
}

/** Before sign-out, so a shared or lost phone stops receiving the company's alerts. */
export async function unregisterThisPhone() {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (token) await unregisterPushDevice(token);
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}
