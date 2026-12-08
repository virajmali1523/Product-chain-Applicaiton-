import { useEffect, type ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import type { PdfProps } from 'react-native-pdf';

import { ErrorState } from '@/components/ui';
import { Radii } from '@/constants/theme';
import { isNativePdfViewerAvailable } from '@/utils/download';

export interface PdfViewerStageProps {
  uri: string;
  headers?: Record<string, string>;
  scale?: number;
  minScale?: number;
  maxScale?: number;
  onLoaded: (pages: number) => void;
  onPageChanged: (page: number, total: number) => void;
  onScaleChanged?: (scale: number) => void;
  onFailed: (msg: string) => void;
}

const NativePdfComponent: ComponentType<PdfProps> | null = (() => {
  if (!isNativePdfViewerAvailable()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-pdf') as {
      default?: ComponentType<PdfProps>;
    };
    return mod.default ?? null;
  } catch {
    return null;
  }
})();

/** Native iOS/Android in-app PDF viewer powered by `react-native-pdf`. */
export function PdfViewerStage({
  uri,
  headers,
  scale,
  minScale = 1,
  maxScale = 5,
  onLoaded,
  onPageChanged,
  onScaleChanged,
  onFailed,
}: PdfViewerStageProps) {
  useEffect(() => {
    if (!NativePdfComponent) {
      console.error(
        '[MoolTrace PDF Preview Error] Native react-native-pdf module unavailable:',
        uri,
      );
    }
  }, [uri]);

  if (!NativePdfComponent) {
    return (
      <View style={styles.errorStage}>
        <ErrorState message="Couldn't preview" />
      </View>
    );
  }

  return (
    <NativePdfComponent
      enableAntialiasing
      enableDoubleTapZoom
      fitPolicy={0}
      maxScale={maxScale}
      minScale={minScale}
      onError={(error) => {
        console.error('[MoolTrace PDF Preview Error]', uri, error);
        const msg =
          error instanceof Error ? error.message : 'Unable to render PDF.';
        onFailed(msg);
      }}
      onLoadComplete={(pages) => onLoaded(pages)}
      onPageChanged={(page, total) => onPageChanged(page, total)}
      onScaleChanged={(nextScale) =>
        onScaleChanged?.(Number(nextScale.toFixed(2)))
      }
      scale={scale}
      source={headers ? { uri, headers, cache: true } : { uri, cache: true }}
      style={styles.pdf}
      trustAllCerts={false}
    />
  );
}

const styles = StyleSheet.create({
  pdf: {
    flex: 1,
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: Radii.md,
  },
  errorStage: {
    width: '100%',
    maxWidth: 420,
  },
});
