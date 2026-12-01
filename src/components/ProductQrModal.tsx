import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { ArrowDownToLine, Copy, QrCode, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage } from '@/api';
import type { Product } from '@/api/types';
import { useToast } from '@/components/ToastProvider';
import {
  Button,
  EmptyState,
  ErrorState,
  FormField,
  KeyValueRow,
  ModalSafeView,
  StatusBadge,
} from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';
import { downloadProtectedAsset } from '@/utils/download';
import { getPublicVerificationUrl } from '@/utils/format';

/** Modal sheet displaying a finished product's QR code, verification link, and share actions. */
export function ProductQrModal({
  product,
  onClose,
  onRegenerate,
}: {
  product: Product;
  onClose: () => void;
  onRegenerate: () => Promise<void>;
}) {
  const { notify } = useToast();
  const [message, setMessage] = useState('');
  const [regenerating, setRegenerating] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const verificationUrl = getPublicVerificationUrl(product.qr_reference);

  const copyUrl = async () => {
    try {
      await Clipboard.setStringAsync(verificationUrl);
      notify('Verification link copied.');
    } catch (error) {
      setMessage(getApiErrorMessage(error));
    }
  };

  const downloadQr = async () => {
    setDownloading(true);
    setMessage('');
    try {
      await downloadProtectedAsset(
        `/api/products/${encodeURIComponent(product.product_id)}/assets/qr/`,
        `${product.batch_number}-qr.png`,
        'image/png',
      );
    } catch (error) {
      setMessage(getApiErrorMessage(error));
    } finally {
      setDownloading(false);
    }
  };

  const regenerate = async () => {
    setRegenerating(true);
    setMessage('');
    try {
      await onRegenerate();
    } catch (error) {
      setMessage(getApiErrorMessage(error));
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <Modal
      animationType="slide"
      navigationBarTranslucent
      onRequestClose={onClose}
      presentationStyle="pageSheet"
      statusBarTranslucent
      visible>
      <ModalSafeView backgroundColor={Palette.paper}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Product QR code</Text>
            <Text style={styles.subtitle}>{product.product_name}</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <X color={Palette.ink} size={20} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} style={styles.safe}>
          <View style={styles.qrPreviewWrap}>
            {product.qr_code_image ? (
              <Image
                contentFit="contain"
                source={{ uri: product.qr_code_image }}
                style={styles.qrImage}
              />
            ) : (
              <EmptyState
                message="QR code image is not available yet."
                title="QR unavailable"
              />
            )}
            <StatusBadge value={product.status} />
          </View>

          <View style={styles.kvBox}>
            <KeyValueRow label="Product" value={product.product_name} />
            <KeyValueRow label="Batch number" value={product.batch_number} />
            <KeyValueRow
              label="Manufacturing run"
              value={
                product.manufacturing?.manufacturing_id ??
                product.manufacturing_record
              }
            />
            <KeyValueRow
              isLast
              label="Product code"
              value={product.qr_reference}
            />
          </View>

          <View style={styles.urlSection}>
            <FormField
              editable={false}
              label="Verification link"
              value={verificationUrl}
            />
            <Button
              iconLeft={<Copy color={Palette.ink} size={15} />}
              onPress={() => void copyUrl()}
              variant="secondary">
              Copy verification link
            </Button>
          </View>

          {message ? <ErrorState message={message} /> : null}

          <Text style={styles.hint}>
            Public verification displays approved product and source-batch
            records. Lab certificates remain private.
          </Text>
        </ScrollView>

        <View style={styles.footer}>
          <Button
            iconLeft={<QrCode color={Palette.ink} size={15} />}
            loading={regenerating}
            onPress={() => void regenerate()}
            style={styles.actionBtn}
            variant="secondary">
            {regenerating ? 'Regenerating…' : 'Regenerate'}
          </Button>
          <Button
            disabled={!product.qr_code_image}
            iconLeft={<ArrowDownToLine color={Palette.white} size={15} />}
            loading={downloading}
            onPress={() => void downloadQr()}
            style={styles.actionBtn}>
            {downloading ? 'Saving…' : 'Share PNG'}
          </Button>
        </View>
      </ModalSafeView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: Palette.paper,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    color: Palette.forest,
    fontSize: 17,
    fontWeight: '700',
  },
  subtitle: {
    color: Palette.muted,
    fontSize: 12,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    backgroundColor: Palette.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 16,
    gap: 16,
  },
  qrPreviewWrap: {
    alignItems: 'center',
    gap: 12,
    padding: 20,
    backgroundColor: Palette.paper,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  qrImage: {
    width: 180,
    height: 180,
    borderRadius: Radii.md,
    backgroundColor: Palette.white,
  },
  kvBox: {
    backgroundColor: Palette.paper,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  urlSection: {
    gap: 8,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: Palette.paper,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  actionBtn: {
    flex: 1,
    minWidth: 0,
  },
  hint: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
});
