import { Platform } from 'react-native';

import { api } from '@/api';

interface ExpoFileSystemModule {
  File: {
    new (...uris: unknown[]): {
      uri: string;
      create: (options?: { overwrite?: boolean }) => void;
      write: (content: string | Uint8Array) => void;
    };
    canPreview: (file: unknown) => Promise<boolean>;
    preview: (file: unknown, options?: { title?: string }) => Promise<void>;
  };
  Paths: {
    cache: unknown;
  };
}

interface ExpoSharingModule {
  isAvailableAsync: () => Promise<boolean>;
  shareAsync: (
    url: string,
    options?: { mimeType?: string; dialogTitle?: string },
  ) => Promise<void>;
}

/** Download an authenticated API binary asset and open the native share/save sheet (or browser download on web). */
export async function downloadProtectedAsset(
  apiPath: string,
  filename: string,
  mimeType: string,
): Promise<void> {
  if (Platform.OS === 'web') {
    const response = await api.get<Blob>(apiPath, { responseType: 'blob' });
    const url = URL.createObjectURL(response.data);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noreferrer';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return;
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { File, Paths } = require('expo-file-system') as ExpoFileSystemModule;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Sharing = require('expo-sharing') as ExpoSharingModule;

  const response = await api.get<ArrayBuffer>(apiPath, {
    responseType: 'arraybuffer',
  });
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  file.write(new Uint8Array(response.data));

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType,
      dialogTitle: filename,
    });
    return;
  }

  if (await File.canPreview(file)) {
    await File.preview(file, { title: filename });
  }
}
