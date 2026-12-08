import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { ErrorState } from '@/components/ui';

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

/** Web/fallback stub for `PdfViewerStage` (Web renders PDFs via iframe inside `FilePreviewModal`). */
export function PdfViewerStage({ uri }: PdfViewerStageProps) {
  useEffect(() => {
    console.error('[MoolTrace PDF Preview Error] PDF viewer unavailable on this surface:', uri);
  }, [uri]);

  return (
    <View style={styles.errorStage}>
      <ErrorState message="Couldn't preview" />
    </View>
  );
}

const styles = StyleSheet.create({
  errorStage: {
    width: '100%',
    maxWidth: 420,
  },
});
