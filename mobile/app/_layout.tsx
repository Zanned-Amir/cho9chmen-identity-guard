import '../global.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { ShareIntentProvider } from 'expo-share-intent';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SharedLinkHandler } from '@/features/browser/SharedLinkHandler';
import { NotificationsBootstrap } from '@/features/notifications/NotificationsBootstrap';

// Share needs a development build; Expo Go has no native share module.
const isExpoGo = Constants.executionEnvironment === 'storeClient';

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());
  const [fontsLoaded] = useFonts({
    'InstrumentSans-SemiBold': require('../assets/fonts/InstrumentSans-SemiBold.ttf'),
    'InstrumentSans-Bold': require('../assets/fonts/InstrumentSans-Bold.ttf'),
  });
  if (!fontsLoaded) return null;

  return (
    <ShareIntentProvider options={{ disabled: isExpoGo, resetOnBackground: true }}>
      <QueryClientProvider client={queryClient}>
        <SafeAreaProvider>
          <StatusBar style="dark" />
          <SharedLinkHandler />
          <NotificationsBootstrap />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="settings" options={{ animation: 'none' }} />
            <Stack.Screen name="browse" />
            <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
          </Stack>
        </SafeAreaProvider>
      </QueryClientProvider>
    </ShareIntentProvider>
  );
}
