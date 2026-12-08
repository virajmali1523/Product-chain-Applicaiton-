import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { isRunningInExpoGo } from 'expo';
import * as Notifications from 'expo-notifications';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { AppKeyboardProvider } from '@/components/KeyboardShell';
import { SlowNetworkBanner } from '@/components/SlowNetworkBanner';
import { ToastProvider } from '@/components/ToastProvider';
import { Palette } from '@/constants/theme';
import {
  configureDownloadNotifications,
  handleDownloadNotificationResponse,
} from '@/utils/downloadNotifications';

configureDownloadNotifications();

SplashScreen.preventAutoHideAsync();
if (!isRunningInExpoGo()) {
  SplashScreen.setOptions({
    duration: 350,
    fade: true,
  });
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 0,
      refetchOnMount: 'always',
    },
  },
});

const MoolTraceNavTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Palette.forest,
    background: Palette.canvas,
    card: Palette.paper,
    text: Palette.ink,
    border: Palette.border,
    notification: Palette.sage,
  },
};

function RootNavigator() {
  const { ready, user } = useAuth();

  useEffect(() => {
    if (ready) {
      void SplashScreen.hideAsync();
    }
  }, [ready]);

  const isSignedIn = Boolean(user);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="scan" />
      <Stack.Screen name="verify/[reference]" />

      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>

      <Stack.Protected guard={isSignedIn}>
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="pending" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="batch/[batchId]" />
      </Stack.Protected>

      <Stack.Protected guard={user?.role === 'ADMIN'}>
        <Stack.Screen name="admin" />
      </Stack.Protected>

      <Stack.Protected guard={user?.role === 'FARMER'}>
        <Stack.Screen name="(farmer)" />
      </Stack.Protected>

      <Stack.Protected guard={user?.role === 'COLLECTOR'}>
        <Stack.Screen name="(collector)" />
      </Stack.Protected>

      <Stack.Protected guard={user?.role === 'LAB'}>
        <Stack.Screen name="(lab)" />
      </Stack.Protected>

      <Stack.Protected guard={user?.role === 'FACTORY'}>
        <Stack.Screen name="(factory)" />
      </Stack.Protected>
    </Stack>
  );
}

function DownloadNotificationObserver() {
  const lastResponse = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (lastResponse) {
      void handleDownloadNotificationResponse(lastResponse);
    }
  }, [lastResponse]);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        void handleDownloadNotificationResponse(response);
      },
    );
    return () => subscription.remove();
  }, []);

  return null;
}

export default function RootLayout() {
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(Palette.paper);
  }, []);

  return (
    <AppKeyboardProvider>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider value={MoolTraceNavTheme}>
            <AuthProvider>
              <ToastProvider>
                <StatusBar style="dark" />
                {Platform.OS !== 'web' ? <DownloadNotificationObserver /> : null}
                <RootNavigator />
                <SlowNetworkBanner />
              </ToastProvider>
            </AuthProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </AppKeyboardProvider>
  );
}
