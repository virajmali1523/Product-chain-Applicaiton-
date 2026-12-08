import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import QRCode from 'qrcode';
import { forwardRef, useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { Palette, Radii } from '@/constants/theme';

export interface QrSvgHandle {
  toDataURL: (callback: (data: string) => void) => void;
}

interface QrCodeViewProps {
  value: string;
  size?: number;
  color?: string;
  backgroundColor?: string;
}

/**
 * Client-side vector QR renderer powered by ISO-18004 QRCode bit matrices.
 * Works identically offline, on Web, and on iOS/Android without relying on backend PNG assets.
 */
export const QrCodeView = forwardRef<Svg, QrCodeViewProps>(function QrCodeView(
  {
    value,
    size = 200,
    color = Palette.forest,
    backgroundColor = Palette.white,
  },
  ref,
) {
  const { moduleCount, pathData } = useMemo(() => {
    const clean = value.trim() || 'MoolTrace';
    const qr = QRCode.create(clean, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const data = qr.modules.data;
    const segments: string[] = [];

    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (data[row * count + col]) {
          segments.push(`M${col},${row}h1v1h-1z`);
        }
      }
    }

    return {
      moduleCount: count,
      pathData: segments.join(''),
    };
  }, [value]);

  const quietZone = 3;
  const totalUnits = moduleCount + quietZone * 2;

  return (
    <View style={[styles.frame, { backgroundColor }]}>
      <Svg
        height={size}
        ref={ref}
        viewBox={`${-quietZone} ${-quietZone} ${totalUnits} ${totalUnits}`}
        width={size}>
        <Rect
          fill={backgroundColor}
          height={totalUnits}
          width={totalUnits}
          x={-quietZone}
          y={-quietZone}
        />
        {pathData ? <Path d={pathData} fill={color} /> : null}
      </Svg>
    </View>
  );
});

function captureSvgDataUrl(svg: Svg): Promise<string> {
  return new Promise((resolve, reject) => {
    const handle = svg as unknown as QrSvgHandle;
    if (typeof handle.toDataURL !== 'function') {
      reject(new Error('QR export is not supported on this SVG surface.'));
      return;
    }
    handle.toDataURL((base64) => {
      if (!base64) {
        reject(new Error('Could not rasterize QR image.'));
        return;
      }
      resolve(base64.replace(/^data:image\/png;base64,/, ''));
    });
  });
}

/**
 * Generates and downloads/shares a high-resolution PNG of the QR verification URL client-side.
 */
export async function exportQrPng({
  value,
  fileName,
  svgRef,
}: {
  value: string;
  fileName: string;
  svgRef?: React.RefObject<Svg | null>;
}): Promise<void> {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');

  if (Platform.OS === 'web') {
    const dataUrl = await QRCode.toDataURL(value, {
      width: 720,
      margin: 3,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#1B3A2D',
        light: '#FFFFFF',
      },
    });
    const anchor = document.createElement('a');
    anchor.href = dataUrl;
    anchor.download = safeName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return;
  }

  if (!svgRef?.current) {
    throw new Error('QR preview is still rendering. Please try again.');
  }

  const base64 = await captureSvgDataUrl(svgRef.current);

  if (Platform.OS === 'android') {
    try {
      const { StorageAccessFramework } =
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        require('expo-file-system/legacy') as {
          StorageAccessFramework: {
            getUriForDirectoryInRoot: (folderName: string) => string;
            requestDirectoryPermissionsAsync: (
              initialFileUrl?: string | null,
            ) => Promise<{ granted: boolean; directoryUri?: string }>;
            createFileAsync: (
              parentUri: string,
              fileName: string,
              mimeType: string,
            ) => Promise<string>;
            writeAsStringAsync: (
              fileUri: string,
              contents: string,
              options?: { encoding?: 'utf8' | 'base64' },
            ) => Promise<void>;
          };
        };
      const initialUri =
        StorageAccessFramework.getUriForDirectoryInRoot('Download');
      const perm =
        await StorageAccessFramework.requestDirectoryPermissionsAsync(initialUri);
      if (perm.granted && perm.directoryUri) {
        const baseName = safeName.replace(/\.png$/i, '');
        const safUri = await StorageAccessFramework.createFileAsync(
          perm.directoryUri,
          baseName,
          'image/png',
        );
        await StorageAccessFramework.writeAsStringAsync(safUri, base64, {
          encoding: 'base64',
        });
        return;
      }
      if (!perm.granted) {
        return;
      }
    } catch {
      // Fall back to cache + share sheet if SAF directory creation fails.
    }
  }

  const baseDir = Paths.cache.exists ? Paths.cache : Paths.document;
  const file = new File(baseDir, safeName);
  try {
    file.write(base64, { encoding: 'base64' });
  } catch {
    file.create({ overwrite: true });
    file.write(base64, { encoding: 'base64' });
  }

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'image/png',
      UTI: 'public.png',
      dialogTitle: `Save ${safeName}`,
    });
  } else {
    throw new Error(`QR saved to ${file.uri}`);
  }
}

const styles = StyleSheet.create({
  frame: {
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
