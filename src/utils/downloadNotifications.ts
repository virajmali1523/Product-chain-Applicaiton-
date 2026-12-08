import * as Linking from 'expo-linking';
import {
  AndroidImportance,
  AndroidNotificationPriority,
  DEFAULT_ACTION_IDENTIFIER,
  clearLastNotificationResponse,
  dismissNotificationAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  type NotificationResponse,
} from 'expo-notifications';
import { Platform } from 'react-native';

export const DOWNLOAD_PROGRESS_CHANNEL_ID = 'mooltrace-downloads-progress';
export const DOWNLOAD_COMPLETE_CHANNEL_ID = 'mooltrace-downloads-complete';

export const DOWNLOAD_PROGRESS_TYPE = 'download-progress';
export const DOWNLOAD_COMPLETE_TYPE = 'download-complete';

interface DownloadNotificationPayload {
  type?: string;
  fileUri?: string;
  fallbackUri?: string;
  filename?: string;
  mimeType?: string;
}

interface ExpoFilePreviewable {
  preview: (options?: { title?: string; mimeType?: string }) => Promise<void>;
}

interface ExpoFileSystemModule {
  File: {
    new (...uris: unknown[]): ExpoFilePreviewable;
  };
}

interface ExpoLegacyFileSystemModule {
  getContentUriAsync: (fileUri: string) => Promise<string>;
}

interface ExpoSharingModule {
  isAvailableAsync: () => Promise<boolean>;
  shareAsync: (
    url: string,
    options?: { mimeType?: string; UTI?: string; dialogTitle?: string },
  ) => Promise<void>;
}

let handlerConfigured = false;
let channelsConfigured = false;
const handledNotificationKeys = new Set<string>();

/** Configure foreground presentation behavior for download progress vs completion alerts. */
export function configureDownloadNotifications(): void {
  if (Platform.OS === 'web' || handlerConfigured) return;
  handlerConfigured = true;

  setNotificationHandler({
    handleNotification: async (notification) => {
      const data = notification.request.content.data as
        | DownloadNotificationPayload
        | undefined;
      const isProgress = data?.type === DOWNLOAD_PROGRESS_TYPE;
      return {
        shouldShowBanner: !isProgress,
        shouldShowList: true,
        shouldPlaySound: !isProgress,
        shouldSetBadge: false,
        priority: isProgress
          ? AndroidNotificationPriority.LOW
          : AndroidNotificationPriority.HIGH,
      };
    },
  });
}

/** Create Android notification channels for download progress and completion if needed. */
export async function ensureDownloadNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android' || channelsConfigured) return;

  configureDownloadNotifications();

  try {
    await setNotificationChannelAsync(DOWNLOAD_PROGRESS_CHANNEL_ID, {
      name: 'Download progress',
      importance: AndroidImportance.LOW,
      enableVibrate: false,
      showBadge: false,
      sound: null,
    });
    await setNotificationChannelAsync(DOWNLOAD_COMPLETE_CHANNEL_ID, {
      name: 'Download complete',
      importance: AndroidImportance.HIGH,
      enableVibrate: true,
      showBadge: true,
      sound: 'default',
    });
    channelsConfigured = true;
  } catch {
    // Ignore channel setup errors on unsupported runtimes.
  }
}

/** Ensure Android notification channels exist and runtime notification permission is requested. */
export async function ensureDownloadNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  configureDownloadNotifications();

  try {
    await ensureDownloadNotificationChannels();

    const current = await getPermissionsAsync();
    if (current.granted) return true;
    const requested = await requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
    return Boolean(requested.granted);
  } catch {
    return false;
  }
}

function toSafeNumber(value: number | bigint | null | undefined): number {
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return 0;
}

function formatByteSize(rawBytes: number | bigint): string {
  const bytes = Math.max(0, toSafeNumber(rawBytes));
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

function formatProgressBody(
  rawBytesWritten: number | bigint,
  rawTotalBytes: number | bigint,
): string {
  const bytesWritten = toSafeNumber(rawBytesWritten);
  const totalBytes = toSafeNumber(rawTotalBytes);
  if (totalBytes > 0) {
    const pct = Math.min(100, Math.round((bytesWritten / totalBytes) * 100));
    const filled = Math.round(pct / 10);
    const bar = `${'█'.repeat(filled)}${'░'.repeat(10 - filled)}`;
    return `${bar} ${pct}% · ${formatByteSize(bytesWritten)} / ${formatByteSize(totalBytes)}`;
  }
  if (bytesWritten > 0) {
    return `Downloading · ${formatByteSize(bytesWritten)}`;
  }
  return 'Starting download…';
}

function progressNotificationId(downloadId: string): string {
  return `download-progress-${downloadId}`;
}

function completeNotificationId(downloadId: string): string {
  return `download-complete-${downloadId}`;
}

/** Present or update an in-progress download notification. */
export async function showDownloadProgressNotification({
  downloadId,
  filename,
  bytesWritten,
  totalBytes,
}: {
  downloadId: string;
  filename: string;
  bytesWritten: number | bigint;
  totalBytes: number | bigint;
}): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await scheduleNotificationAsync({
      identifier: progressNotificationId(downloadId),
      content: {
        title: `Downloading ${filename}`,
        body: formatProgressBody(bytesWritten, totalBytes),
        sticky: true,
        autoDismiss: false,
        sound: false,
        priority: AndroidNotificationPriority.LOW,
        data: {
          type: DOWNLOAD_PROGRESS_TYPE,
          filename,
        },
      },
      trigger:
        Platform.OS === 'android'
          ? { channelId: DOWNLOAD_PROGRESS_CHANNEL_ID }
          : null,
    });
  } catch {
    // Do not interrupt download if notification delivery fails.
  }
}

/** Dismiss an active download-progress notification. */
export async function dismissDownloadProgressNotification(
  downloadId: string,
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await dismissNotificationAsync(
      progressNotificationId(downloadId),
    );
  } catch {
    // Ignore missing/already-dismissed notifications.
  }
}

/** Dismiss progress and show a clickable "Download complete" notification. */
export async function showDownloadCompleteNotification({
  downloadId,
  filename,
  mimeType,
  fileUri,
  fallbackUri,
}: {
  downloadId: string;
  filename: string;
  mimeType: string;
  fileUri: string;
  fallbackUri?: string;
}): Promise<void> {
  if (Platform.OS === 'web') return;
  await dismissDownloadProgressNotification(downloadId);

  try {
    await scheduleNotificationAsync({
      identifier: completeNotificationId(downloadId),
      content: {
        title: 'Download complete',
        body: `${filename} · Tap to open`,
        sound: 'default',
        autoDismiss: true,
        priority: AndroidNotificationPriority.HIGH,
        data: {
          type: DOWNLOAD_COMPLETE_TYPE,
          fileUri,
          fallbackUri,
          filename,
          mimeType,
        },
      },
      trigger:
        Platform.OS === 'android'
          ? { channelId: DOWNLOAD_COMPLETE_CHANNEL_ID }
          : null,
    });
  } catch {
    // Do not fail download result if notification delivery fails.
  }
}

/** Open a downloaded file directly from the path/URI where it is stored on the device. */
export async function openDownloadedFileFromDevicePath({
  fileUri,
  fallbackUri,
  filename,
  mimeType,
}: {
  fileUri: string;
  fallbackUri?: string;
  filename: string;
  mimeType?: string;
}): Promise<boolean> {
  if (!fileUri || Platform.OS === 'web') return false;

  const { File } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('expo-file-system') as ExpoFileSystemModule;

  try {
    const storedFile = new File(fileUri);
    await storedFile.preview({
      title: filename,
      mimeType,
    });
    return true;
  } catch {
    // Continue to OS URL / fallback copy openers below.
  }

  if (Platform.OS === 'android') {
    try {
      await Linking.openURL(fileUri);
      return true;
    } catch {
      // Fallback to local document copy content:// URI below.
    }
  }

  if (fallbackUri) {
    try {
      const backupFile = new File(fallbackUri);
      await backupFile.preview({
        title: filename,
        mimeType,
      });
      return true;
    } catch {
      // Try FileProvider / share sheet below.
    }

    if (Platform.OS === 'android') {
      try {
        const { getContentUriAsync } =
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          require('expo-file-system/legacy') as ExpoLegacyFileSystemModule;
        const contentUri = await getContentUriAsync(fallbackUri);
        await Linking.openURL(contentUri);
        return true;
      } catch {
        // Fallback to sharing below.
      }
    }
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Sharing = require('expo-sharing') as ExpoSharingModule;
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(fallbackUri || fileUri, {
        mimeType,
        dialogTitle: `Open ${filename}`,
      });
      return true;
    }
  } catch (error) {
    console.error(
      '[MoolTrace Open Downloaded File Error]',
      { fileUri, fallbackUri, filename, mimeType },
      error,
    );
  }

  console.error('[MoolTrace Open Downloaded File Error] No opener available:', {
    fileUri,
    fallbackUri,
    filename,
    mimeType,
  });
  return false;
}

/** Handle a tap on a completed-download notification, deduplicating repeated events. */
export async function handleDownloadNotificationResponse(
  response: NotificationResponse | null | undefined,
): Promise<boolean> {
  if (!response) return false;
  if (response.actionIdentifier !== DEFAULT_ACTION_IDENTIFIER) {
    return false;
  }

  const data = response.notification.request.content.data as
    | DownloadNotificationPayload
    | undefined;
  if (data?.type !== DOWNLOAD_COMPLETE_TYPE || !data.fileUri) {
    return false;
  }

  const dedupeKey = `${response.notification.request.identifier}:${response.notification.date}`;
  if (handledNotificationKeys.has(dedupeKey)) {
    return false;
  }
  handledNotificationKeys.add(dedupeKey);

  try {
    clearLastNotificationResponse();
  } catch {
    // Ignore on older platforms.
  }

  return openDownloadedFileFromDevicePath({
    fileUri: data.fileUri,
    fallbackUri: data.fallbackUri,
    filename: data.filename || 'Downloaded file',
    mimeType: data.mimeType,
  });
}
