import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { useSession } from '@/features/auth/session';
import { registerThisPhone, setupNotifications } from './push';

/** Channel at launch, token refresh when signed in, fresh alerts when one arrives or is tapped. */
export function NotificationsBootstrap() {
  const status = useSession((s) => s.status);
  const queryClient = useQueryClient();

  useEffect(() => {
    void setupNotifications();
  }, []);

  useEffect(() => {
    if (status === 'signedIn') void registerThisPhone();
  }, [status]);

  useEffect(() => {
    const received = Notifications.addNotificationReceivedListener(() =>
      queryClient.invalidateQueries({ queryKey: ['feed'] }),
    );
    const tapped = Notifications.addNotificationResponseReceivedListener(() => {
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      router.navigate('/');
    });
    return () => {
      received.remove();
      tapped.remove();
    };
  }, [queryClient]);

  return null;
}
