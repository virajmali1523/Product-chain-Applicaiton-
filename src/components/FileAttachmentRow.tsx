import { Download, Eye, FileImage, FileText, Film } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FilePreviewModal } from '@/components/FilePreviewModal';
import { useToast } from '@/components/ToastProvider';
import { Button } from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';
import {
  downloadRemoteFile,
  isImageMimeOrName,
  isPdfMimeOrName,
  isVideoMimeOrName,
  viewRemoteFile,
  type PreviewAsset,
} from '@/utils/download';

export interface FileTarget {
  key: string;
  urlOrPath: string;
  filename?: string;
  mimeType?: string;
}

/**
 * Shared state hook for separate View and Download actions across certificates,
 * field evidence photos/documents, and product images.
 */
export function useFileActions(onErrorMessage?: (msg: string) => void) {
  const { notify } = useToast();
  const [previewAsset, setPreviewAsset] = useState<PreviewAsset | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const reportUiError = (userMessage: string) => {
    notify(userMessage, 'error');
    if (onErrorMessage) {
      onErrorMessage(userMessage);
    }
  };

  const viewFile = async ({
    key,
    urlOrPath,
    filename,
    mimeType,
  }: FileTarget) => {
    const actionKey = `view:${key}`;
    setBusyAction(actionKey);
    try {
      const result = await viewRemoteFile({ urlOrPath, filename, mimeType });
      if (result.previewAsset) {
        setPreviewAsset(result.previewAsset);
      }
    } catch (error) {
      console.error(
        '[MoolTrace View Error]',
        { urlOrPath, filename, mimeType },
        error,
      );
      reportUiError("Couldn't preview");
    } finally {
      setBusyAction((curr) => (curr === actionKey ? null : curr));
    }
  };

  const downloadFile = async ({
    key,
    urlOrPath,
    filename,
    mimeType,
  }: FileTarget) => {
    const actionKey = `download:${key}`;
    setBusyAction(actionKey);
    try {
      const result = await downloadRemoteFile({ urlOrPath, filename, mimeType });
      if (result.status === 'downloaded') {
        notify(`Downloaded ${result.filename}`);
      }
    } catch (error) {
      console.error(
        '[MoolTrace Download Error]',
        { urlOrPath, filename, mimeType },
        error,
      );
      reportUiError("Couldn't download");
    } finally {
      setBusyAction((curr) => (curr === actionKey ? null : curr));
    }
  };

  const previewModal = (
    <FilePreviewModal
      asset={previewAsset}
      onClose={() => setPreviewAsset(null)}
    />
  );

  return {
    busyAction,
    isViewing: (key: string) => busyAction === `view:${key}`,
    isDownloading: (key: string) => busyAction === `download:${key}`,
    viewFile,
    downloadFile,
    previewModal,
  };
}

/** Side-by-side dedicated View and Download buttons. */
export function FileActionPair({
  viewLabel = 'View',
  downloadLabel = 'Download',
  viewing = false,
  downloading = false,
  disabled = false,
  compact = false,
  onView,
  onDownload,
}: {
  viewLabel?: string;
  downloadLabel?: string;
  viewing?: boolean;
  downloading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onView: () => void;
  onDownload: () => void;
}) {
  return (
    <View style={styles.actionRow}>
      <Button
        disabled={disabled || downloading}
        iconLeft={<Eye color={Palette.ink} size={compact ? 14 : 15} />}
        loading={viewing}
        onPress={onView}
        style={[styles.actionBtn, compact && styles.compactBtn]}
        variant="secondary">
        {viewing ? 'Opening…' : viewLabel}
      </Button>
      <Button
        disabled={disabled || viewing}
        iconLeft={<Download color={Palette.white} size={compact ? 14 : 15} />}
        loading={downloading}
        onPress={onDownload}
        style={[styles.actionBtn, compact && styles.compactBtn]}>
        {downloading ? 'Saving…' : downloadLabel}
      </Button>
    </View>
  );
}

/** Card row for a field evidence item, document, or image with separate View and Download buttons. */
export function FileAttachmentRow({
  title,
  subtitle,
  kind,
  mimeType,
  filename,
  viewing,
  downloading,
  onView,
  onDownload,
}: {
  title: string;
  subtitle?: string;
  kind?: 'PHOTO' | 'DOCUMENT' | string;
  mimeType?: string;
  filename?: string;
  viewing?: boolean;
  downloading?: boolean;
  onView: () => void;
  onDownload: () => void;
}) {
  const isImage =
    kind === 'PHOTO' || isImageMimeOrName(mimeType, filename || title);
  const isVideo = isVideoMimeOrName(mimeType, filename || title);
  const isPdf = isPdfMimeOrName(mimeType, filename || title);

  const badgeLabel = isImage
    ? 'Image'
    : isVideo
      ? 'Video'
      : isPdf
        ? 'PDF'
        : 'Doc';

  return (
    <View style={styles.card}>
      <View style={styles.metaRow}>
        <View style={styles.iconBox}>
          {isImage ? (
            <FileImage color={Palette.forest} size={17} />
          ) : isVideo ? (
            <Film color={Palette.forest} size={17} />
          ) : (
            <FileText color={Palette.forest} size={17} />
          )}
        </View>
        <View style={styles.copy}>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={styles.subtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={styles.kindPill}>
          <Text style={styles.kindText}>{badgeLabel}</Text>
        </View>
      </View>

      <FileActionPair
        compact
        downloading={downloading}
        onDownload={onDownload}
        onView={onView}
        viewing={viewing}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surfaceMuted,
    gap: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: Radii.sm,
    backgroundColor: Palette.greenBg,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  subtitle: {
    color: Palette.muted,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  kindPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  kindText: {
    color: Palette.forest,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    minWidth: 0,
  },
  compactBtn: {
    minHeight: 38,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
});
