import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as WebBrowser from 'expo-web-browser';
import {
  Download,
  ExternalLink,
  FileImage,
  FileText,
  Film,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react-native';
import { createElement, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  SafeAreaProvider,
  initialWindowMetrics,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { PdfViewerStage } from '@/components/PdfViewerStage';
import { ToastViewport, useToast } from '@/components/ToastProvider';
import { Button, ErrorState } from '@/components/ui';
import {
  IMAGE_MAX_SCALE,
  IMAGE_MIN_SCALE,
  ZoomableImageStage,
  type ZoomableImageHandle,
} from '@/components/ZoomableImageStage';
import { Palette, Radii } from '@/constants/theme';
import { downloadRemoteFile, type PreviewAsset } from '@/utils/download';

/**
 * Edge-to-edge full-screen in-app preview modal supporting:
 * - Images (`expo-image`)
 * - Videos (`expo-video`)
 * - PDFs (`react-native-pdf` on native builds, inline `<iframe>` on Web)
 * - External browser handoff (`expo-web-browser`)
 * - Direct device download (`expo-file-system` + `expo-sharing`)
 */
export function FilePreviewModal({
  asset,
  onClose,
}: {
  asset: PreviewAsset | null;
  onClose: () => void;
}) {
  if (!asset) return null;

  return (
    <Modal
      animationType="fade"
      navigationBarTranslucent
      onRequestClose={onClose}
      presentationStyle="fullScreen"
      statusBarTranslucent
      visible>
      <StatusBar style="light" />
      <GestureHandlerRootView style={styles.modalProvider}>
        <SafeAreaProvider
          initialMetrics={initialWindowMetrics}
          style={styles.modalProvider}>
          <PreviewModalBody asset={asset} key={asset.uri} onClose={onClose} />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </Modal>
  );
}

function VideoPreviewStage({
  uri,
  headers,
  onError,
}: {
  uri: string;
  headers?: Record<string, string>;
  onError: (errorMessage?: string) => void;
}) {
  const player = useVideoPlayer(
    headers ? { uri, headers } : { uri },
    (p) => {
      p.loop = false;
      p.play();
    },
  );

  useEffect(() => {
    const sub = player.addListener('statusChange', (payload) => {
      if (payload.status === 'error') {
        onError(payload.error?.message);
      }
    });
    return () => sub.remove();
  }, [onError, player]);

  return (
    <VideoView
      allowsPictureInPicture
      contentFit="contain"
      nativeControls
      player={player}
      style={styles.video}
    />
  );
}

function PreviewModalBody({
  asset,
  onClose,
}: {
  asset: PreviewAsset;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { notify } = useToast();
  const imageZoomRef = useRef<ZoomableImageHandle>(null);
  const [downloading, setDownloading] = useState(false);
  const [loading, setLoading] = useState(
    asset.kind === 'image' ||
      (asset.kind === 'pdf' && Platform.OS !== 'web'),
  );
  const [loadError, setLoadError] = useState('');
  const [pageLabel, setPageLabel] = useState('');
  const [zoomScale, setZoomScale] = useState(1);
  const [pdfRequestedScale, setPdfRequestedScale] = useState<
    number | undefined
  >(undefined);

  useEffect(() => {
    return () => {
      if (
        Platform.OS === 'web' &&
        asset.isObjectUrl &&
        asset.uri.startsWith('blob:')
      ) {
        URL.revokeObjectURL(asset.uri);
      }
    };
  }, [asset]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const result = await downloadRemoteFile({
        urlOrPath: asset.sourceUrl || asset.uri,
        filename: asset.filename,
        mimeType: asset.mimeType,
      });
      if (result.status === 'downloaded') {
        notify(`Downloaded ${result.filename}`);
      }
    } catch (error) {
      console.error(
        '[MoolTrace Download Error]',
        {
          urlOrPath: asset.sourceUrl || asset.uri,
          filename: asset.filename,
          mimeType: asset.mimeType,
        },
        error,
      );
      notify("Couldn't download", 'error');
    } finally {
      setDownloading(false);
    }
  };

  const handleOpenExternal = async () => {
    const targetUrl =
      asset.externalUrl ||
      (Platform.OS === 'web' ? asset.uri : undefined);
    if (!targetUrl) return;
    try {
      await WebBrowser.openBrowserAsync(targetUrl);
    } catch (error) {
      console.error(
        '[MoolTrace External Preview Error]',
        { targetUrl, filename: asset.filename },
        error,
      );
      notify("Couldn't preview", 'error');
    }
  };

  const canOpenExternal =
    Boolean(asset.externalUrl) ||
    (Platform.OS === 'web' &&
      (asset.kind === 'pdf' || asset.kind === 'document'));

  const isWebFrame =
    (asset.kind === 'pdf' || asset.kind === 'document') &&
    Platform.OS === 'web';
  const isNativePdf = asset.kind === 'pdf' && Platform.OS !== 'web';
  const isZoomableImage =
    !loadError && asset.kind !== 'video' && !isWebFrame && !isNativePdf;
  const showInteractiveZoomButtons =
    !loadError &&
    (isZoomableImage || (isNativePdf && Platform.OS === 'ios'));
  const isZoomed = zoomScale > 1.05;

  const updatePdfZoom = (target: number) => {
    const clamped = Math.min(
      Math.max(Number(target.toFixed(2)), IMAGE_MIN_SCALE),
      IMAGE_MAX_SCALE,
    );
    setPdfRequestedScale((prev) =>
      prev === clamped ? Number((clamped + 0.001).toFixed(3)) : clamped,
    );
    setZoomScale(clamped);
  };

  const handleZoomIn = () => {
    if (isZoomableImage) {
      imageZoomRef.current?.zoomIn();
      return;
    }
    if (isNativePdf) {
      const step = zoomScale >= 2 ? 1 : 0.5;
      updatePdfZoom(zoomScale + step);
    }
  };

  const handleZoomOut = () => {
    if (isZoomableImage) {
      imageZoomRef.current?.zoomOut();
      return;
    }
    if (isNativePdf) {
      const step = zoomScale > 2.5 ? 1 : 0.5;
      updatePdfZoom(zoomScale - step);
    }
  };

  const handleZoomReset = () => {
    if (isZoomableImage) {
      imageZoomRef.current?.resetZoom();
      return;
    }
    if (isNativePdf) {
      updatePdfZoom(IMAGE_MIN_SCALE);
    }
  };

  const subtitleParts = [asset.mimeType];
  if (pageLabel) subtitleParts.push(pageLabel);
  if (isZoomed) subtitleParts.push(`${zoomScale.toFixed(1)}×`);

  const HeaderIcon =
    asset.kind === 'image'
      ? FileImage
      : asset.kind === 'video'
        ? Film
        : FileText;

  return (
    <View style={styles.root}>
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 12) + 8,
            paddingLeft: Math.max(insets.left, 16),
            paddingRight: Math.max(insets.right, 16),
          },
        ]}>
        <View style={styles.titleRow}>
          <View style={styles.iconBadge}>
            <HeaderIcon color={Palette.white} size={16} />
          </View>
          <View style={styles.titleCopy}>
            <Text numberOfLines={1} style={styles.title}>
              {asset.filename}
            </Text>
            <Text numberOfLines={1} style={styles.subtitle}>
              {subtitleParts.join(' · ')}
            </Text>
          </View>
        </View>
        {canOpenExternal ? (
          <Pressable
            accessibilityLabel="Open externally"
            onPress={() => void handleOpenExternal()}
            style={styles.headerActionBtn}>
            <ExternalLink color={Palette.white} size={18} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityLabel="Close preview"
          onPress={onClose}
          style={styles.closeBtn}>
          <X color={Palette.white} size={20} />
        </Pressable>
      </View>

      <View style={styles.stage}>
        {loading && !loadError ? (
          <View style={styles.loaderOverlay}>
            <ActivityIndicator color={Palette.white} size="large" />
            <Text style={styles.loaderText}>Loading preview…</Text>
          </View>
        ) : null}

        {loadError ? (
          <View style={styles.errorStage}>
            <ErrorState message={loadError} />
          </View>
        ) : asset.kind === 'video' ? (
          <VideoPreviewStage
            headers={asset.headers}
            onError={(msg) => {
              console.error(
                '[MoolTrace Video Preview Error]',
                { uri: asset.uri, filename: asset.filename, msg },
              );
              setLoading(false);
              setLoadError("Couldn't preview");
            }}
            uri={asset.uri}
          />
        ) : (asset.kind === 'pdf' || asset.kind === 'document') &&
          Platform.OS === 'web' ? (
          <View style={styles.webFrameWrap}>
            {createElement('iframe', {
              src: asset.uri,
              title: asset.filename,
              style: {
                width: '100%',
                height: '100%',
                border: 'none',
                backgroundColor: '#FFFFFF',
              },
            })}
          </View>
        ) : asset.kind === 'pdf' ? (
          <PdfViewerStage
            headers={asset.headers}
            maxScale={IMAGE_MAX_SCALE}
            minScale={IMAGE_MIN_SCALE}
            onFailed={(msg) => {
              console.error(
                '[MoolTrace PDF Preview Error]',
                { uri: asset.uri, filename: asset.filename, msg },
              );
              setLoading(false);
              setLoadError("Couldn't preview");
            }}
            onLoaded={(pages) => {
              setLoading(false);
              setPageLabel(`Page 1 of ${pages}`);
            }}
            onPageChanged={(page, total) =>
              setPageLabel(`Page ${page} of ${total}`)
            }
            onScaleChanged={(nextScale) => setZoomScale(nextScale)}
            scale={Platform.OS === 'ios' ? pdfRequestedScale : undefined}
            uri={asset.uri}
          />
        ) : (
          <ZoomableImageStage
            headers={asset.headers}
            onError={(errorMessage) => {
              console.error(
                '[MoolTrace Image Preview Error]',
                { uri: asset.uri, filename: asset.filename, errorMessage },
              );
              setLoading(false);
              setLoadError("Couldn't preview");
            }}
            onLoadEnd={() => setLoading(false)}
            onScaleChange={(nextScale) => setZoomScale(nextScale)}
            ref={imageZoomRef}
            uri={asset.uri}
          />
        )}

        {showInteractiveZoomButtons && !loading ? (
          <View
            pointerEvents="box-none"
            style={[
              styles.zoomBarWrap,
              {
                right: Math.max(insets.right, 14),
              },
            ]}>
            <View style={styles.zoomBar}>
              <Pressable
                accessibilityLabel="Zoom out"
                disabled={zoomScale <= IMAGE_MIN_SCALE + 0.01}
                onPress={handleZoomOut}
                style={({ pressed }) => [
                  styles.zoomBtn,
                  zoomScale <= IMAGE_MIN_SCALE + 0.01 && styles.zoomBtnDisabled,
                  pressed && styles.zoomBtnPressed,
                ]}>
                <ZoomOut color={Palette.white} size={17} />
              </Pressable>

              <Pressable
                accessibilityLabel="Reset zoom"
                disabled={!isZoomed}
                onPress={handleZoomReset}
                style={({ pressed }) => [
                  styles.zoomReadoutBtn,
                  pressed && isZoomed && styles.zoomBtnPressed,
                ]}>
                {isZoomed ? (
                  <RotateCcw color="rgba(255,255,255,0.85)" size={12} />
                ) : null}
                <Text style={styles.zoomReadoutText}>
                  {`${Math.round(zoomScale * 100)}%`}
                </Text>
              </Pressable>

              <Pressable
                accessibilityLabel="Zoom in"
                disabled={zoomScale >= IMAGE_MAX_SCALE - 0.01}
                onPress={handleZoomIn}
                style={({ pressed }) => [
                  styles.zoomBtn,
                  zoomScale >= IMAGE_MAX_SCALE - 0.01 && styles.zoomBtnDisabled,
                  pressed && styles.zoomBtnPressed,
                ]}>
                <ZoomIn color={Palette.white} size={17} />
              </Pressable>
            </View>
          </View>
        ) : isNativePdf && !loading && !loadError && isZoomed ? (
          <View
            pointerEvents="none"
            style={[
              styles.zoomBarWrap,
              {
                right: Math.max(insets.right, 14),
              },
            ]}>
            <View style={styles.zoomBar}>
              <View style={styles.zoomReadoutBtn}>
                <Text style={styles.zoomReadoutText}>
                  {`${Math.round(zoomScale * 100)}%`}
                </Text>
              </View>
            </View>
          </View>
        ) : null}
      </View>

      <View
        style={[
          styles.footer,
          {
            paddingBottom: Math.max(insets.bottom, 12) + 8,
            paddingLeft: Math.max(insets.left, 16),
            paddingRight: Math.max(insets.right, 16),
          },
        ]}>
        <Button
          onPress={onClose}
          style={styles.footerBtn}
          variant="secondary">
          Close
        </Button>
        <Button
          iconLeft={<Download color={Palette.white} size={15} />}
          loading={downloading}
          onPress={() => void handleDownload()}
          style={styles.footerBtn}>
          {downloading ? 'Downloading…' : 'Download'}
        </Button>
      </View>

      <ToastViewport bottomOffset={Math.max(insets.bottom, 12) + 80} />
    </View>
  );
}

const styles = StyleSheet.create({
  modalProvider: {
    flex: 1,
    backgroundColor: '#0E1713',
  },
  root: {
    flex: 1,
    backgroundColor: '#0E1713',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.12)',
    backgroundColor: '#13211B',
  },
  titleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: Radii.md,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    color: Palette.white,
    fontSize: 15,
    fontWeight: '700',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 11,
  },
  headerActionBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.full,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.full,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0E1713',
    overflow: 'hidden',
  },
  zoomBarWrap: {
    position: 'absolute',
    bottom: 14,
    zIndex: 4,
  },
  zoomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 5,
    borderRadius: Radii.full,
    backgroundColor: 'rgba(19, 33, 27, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  zoomBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomBtnPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  zoomBtnDisabled: {
    opacity: 0.35,
  },
  zoomReadoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minWidth: 54,
    height: 30,
    paddingHorizontal: 8,
    borderRadius: Radii.full,
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  zoomReadoutText: {
    color: Palette.white,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  video: {
    width: '100%',
    height: '100%',
  },
  webFrameWrap: {
    width: '100%',
    height: '100%',
    backgroundColor: Palette.white,
  },
  loaderOverlay: {
    position: 'absolute',
    zIndex: 2,
    alignItems: 'center',
    gap: 10,
  },
  loaderText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
  },
  errorStage: {
    width: '100%',
    maxWidth: 420,
    paddingHorizontal: 16,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
    backgroundColor: '#13211B',
  },
  footerBtn: {
    flex: 1,
    minWidth: 0,
  },
});
