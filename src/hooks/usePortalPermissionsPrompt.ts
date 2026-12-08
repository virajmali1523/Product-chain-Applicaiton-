import { Camera } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import {
  getPermissionsAsync as getNotificationPermissionsAsync,
  requestPermissionsAsync as requestNotificationPermissionsAsync,
} from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ensureDownloadNotificationChannels } from '@/utils/downloadNotifications';

const promptedLoginSessions = new Set<string>();

interface PermissionCheckStep {
  get: () => Promise<{ status: string; canAskAgain?: boolean }>;
  request: () => Promise<{ status: string }>;
}

const REQUIRED_PERMISSION_STEPS: PermissionCheckStep[] = [
  {
    get: () => Camera.getCameraPermissionsAsync(),
    request: () => Camera.requestCameraPermissionsAsync(),
  },
  {
    get: () => ImagePicker.getMediaLibraryPermissionsAsync(),
    request: () => ImagePicker.requestMediaLibraryPermissionsAsync(),
  },
  {
    get: () => Location.getForegroundPermissionsAsync(),
    request: () => Location.requestForegroundPermissionsAsync(),
  },
  {
    get: async () => {
      await ensureDownloadNotificationChannels();
      return getNotificationPermissionsAsync();
    },
    request: () =>
      requestNotificationPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
        },
      }),
  },
];

/**
 * Requests required native app permissions (Camera, Photo Library, Foreground Location,
 * and Notifications) sequentially once per authenticated login session when landing on a
 * portal home screen.
 */
export function usePortalPermissionsPrompt() {
  const { ready, user, sessionNonce } = useAuth();

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (!ready || !user) return;

    const sessionKey = `${user.user_id}:${sessionNonce}`;
    if (promptedLoginSessions.has(sessionKey)) {
      return;
    }

    let cancelled = false;

    const timer = setTimeout(() => {
      if (cancelled) return;
      promptedLoginSessions.add(sessionKey);

      void (async () => {
        for (const step of REQUIRED_PERMISSION_STEPS) {
          if (cancelled) return;
          try {
            const current = await step.get();
            if (cancelled) return;
            if (current.status !== 'granted' && current.canAskAgain !== false) {
              await step.request();
            }
          } catch {
            // Continue prompting remaining permissions even if one module is unavailable.
          }
        }
      })();
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ready, sessionNonce, user]);
}
