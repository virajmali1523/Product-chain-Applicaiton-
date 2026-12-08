import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowDownToLine,
  ChevronRight,
  Copy,
  QrCode,
} from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type Svg from 'react-native-svg';

import { factoryApi, getApiErrorMessage } from '@/api';
import { DetailHeader } from '@/components/DetailHeader';
import { FileActionPair, useFileActions } from '@/components/FileAttachmentRow';
import { QrCodeView, exportQrPng } from '@/components/QrCodeView';
import { useToast } from '@/components/ToastProvider';
import {
  Button,
  Card,
  EmptyState,
  KeyValueRow,
  PageHeader,
  ProductDetailSkeleton,
  ScreenLayout,
  StatusBadge,
} from '@/components/ui';
import { formatStatusLabel } from '@/constants/status';
import { Palette, Radii } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';
import {
  formatDate,
  formatQuantity,
  getPublicVerificationUrl,
} from '@/utils/format';

export default function ProductDetailScreen() {
  const { productId = '' } = useLocalSearchParams<{ productId?: string }>();
  const decodedId = decodeURIComponent(productId);
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const svgRef = useRef<Svg | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const {
    isViewing,
    isDownloading,
    viewFile,
    downloadFile,
    previewModal,
  } = useFileActions();

  const productsQuery = useQuery({
    queryKey: ['factory', 'products'],
    queryFn: () => factoryApi.products(),
  });

  useFocusRefetch(() => {
    void productsQuery.refetch();
  });

  const product = productsQuery.data?.results.find(
    (item) => item.product_id === decodedId,
  );

  const verificationUrl = product
    ? product.verification_url?.trim() ||
      getPublicVerificationUrl(product.qr_reference)
    : '';

  const copyLink = async () => {
    if (!verificationUrl) return;
    try {
      await Clipboard.setStringAsync(verificationUrl);
      notify('Verification link copied.');
    } catch (error) {
      notify(getApiErrorMessage(error), 'error');
    }
  };

  const shareQr = async () => {
    if (!product || !verificationUrl) return;
    setDownloading(true);
    try {
      await exportQrPng({
        value: verificationUrl,
        fileName: `${product.batch_number}-qr.png`,
        svgRef,
      });
    } catch (error) {
      notify(getApiErrorMessage(error), 'error');
    } finally {
      setDownloading(false);
    }
  };

  const regenerateQr = async () => {
    if (!product) return;
    setRegenerating(true);
    try {
      await factoryApi.regenerateQr(product.product_id);
      await queryClient.invalidateQueries({ queryKey: ['factory', 'products'] });
      notify('Product QR code regenerated.');
    } catch (error) {
      notify(getApiErrorMessage(error), 'error');
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <ScreenLayout
      footer={
        product ? (
          <View style={styles.footerRow}>
            <Button
              iconLeft={<Copy color={Palette.ink} size={15} />}
              onPress={() => void copyLink()}
              style={styles.footerBtn}
              variant="secondary">
              Copy link
            </Button>
            <Button
              disabled={!verificationUrl}
              iconLeft={<ArrowDownToLine color={Palette.white} size={15} />}
              loading={downloading}
              onPress={() => void shareQr()}
              style={styles.footerBtn}>
              Share QR PNG
            </Button>
          </View>
        ) : undefined
      }
      header={
        <DetailHeader
          status={product?.status}
          subtitle={product?.batch_number}
          title={product?.product_name ?? 'Product Details'}
        />
      }
      onRefresh={() => void productsQuery.refetch()}
      refreshing={productsQuery.isRefetching}>
      {productsQuery.isLoading || productsQuery.isFetching ? (
        <ProductDetailSkeleton />
      ) : productsQuery.error || !product ? (
        <EmptyState
          action={
            <Button
              onPress={() =>
                productsQuery.error
                  ? void productsQuery.refetch()
                  : router.back()
              }
              variant="secondary">
              {productsQuery.error ? 'Refresh' : 'Go back'}
            </Button>
          }
          badge="No data found"
          message="The requested product record could not be found."
          title="Product not found"
          variant="notFound"
        />
      ) : (
        <>
          <PageHeader
            description={`${product.product_type} · Batch ${product.batch_number}`}
            eyebrow="Finished product"
            title={product.product_name}
          />

          <Card glass>
            <View style={styles.heroRow}>
              {product.product_image ? (
                <Pressable
                  accessibilityLabel="Preview product image"
                  onPress={() =>
                    void viewFile({
                      key: `prod-img-${product.product_id}`,
                      urlOrPath: product.product_image!,
                      filename: `${product.batch_number}-product.jpg`,
                      mimeType: 'image/jpeg',
                    })
                  }>
                  <Image
                    contentFit="cover"
                    source={{ uri: product.product_image }}
                    style={styles.productImage}
                  />
                </Pressable>
              ) : null}
              <View style={styles.heroMeta}>
                <StatusBadge value={product.status} />
                <Text style={styles.heroTitle}>{product.product_name}</Text>
                <Text style={styles.heroSub}>
                  {formatQuantity(product.total_quantity)} {product.unit} ·{' '}
                  {formatDate(product.manufacture_date)}
                </Text>
              </View>
            </View>
            {product.product_image ? (
              <View style={styles.imageActions}>
                <FileActionPair
                  compact
                  downloadLabel="Download image"
                  downloading={isDownloading(`prod-img-${product.product_id}`)}
                  onDownload={() =>
                    void downloadFile({
                      key: `prod-img-${product.product_id}`,
                      urlOrPath: product.product_image!,
                      filename: `${product.batch_number}-product.jpg`,
                      mimeType: 'image/jpeg',
                    })
                  }
                  onView={() =>
                    void viewFile({
                      key: `prod-img-${product.product_id}`,
                      urlOrPath: product.product_image!,
                      filename: `${product.batch_number}-product.jpg`,
                      mimeType: 'image/jpeg',
                    })
                  }
                  viewLabel="View image"
                  viewing={isViewing(`prod-img-${product.product_id}`)}
                />
              </View>
            ) : null}
          </Card>

          <Card subtitle="Product label & batch metadata" title="Product specifications">
            <KeyValueRow label="Product ID" value={product.product_id} />
            <KeyValueRow label="Product type" value={product.product_type} />
            <KeyValueRow label="Batch number" value={product.batch_number} />
            <KeyValueRow label="Product code" value={product.qr_reference} />
            <KeyValueRow
              label="Total quantity"
              value={`${formatQuantity(product.total_quantity)} ${product.unit}`}
            />
            <KeyValueRow
              label="Manufacture date"
              value={formatDate(product.manufacture_date)}
            />
            <KeyValueRow
              label="Expiry date"
              value={
                product.expiry_date ? formatDate(product.expiry_date) : '—'
              }
            />
            <KeyValueRow
              label="Status"
              value={formatStatusLabel(product.status)}
            />
            <KeyValueRow
              isLast
              label="Description"
              value={product.description || '—'}
            />
          </Card>

          <Card
            actions={
              <Button
                iconLeft={<QrCode color={Palette.ink} size={14} />}
                loading={regenerating}
                onPress={() => void regenerateQr()}
                style={styles.regenBtn}
                variant="secondary">
                Regenerate
              </Button>
            }
            subtitle="Consumer verification code"
            title="QR code">
            <View style={styles.qrCenter}>
              {verificationUrl ? (
                <QrCodeView ref={svgRef} size={200} value={verificationUrl} />
              ) : (
                <EmptyState
                  badge="QR pending"
                  compact
                  message="Verification URL is not available yet."
                  title="QR unavailable"
                  variant="qr"
                />
              )}
            </View>
          </Card>

          <Card subtitle="Linked production record" title="Manufacturing run">
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/(factory)/manufacturing/[manufacturingId]',
                  params: {
                    manufacturingId:
                      product.manufacturing?.manufacturing_id ??
                      product.manufacturing_record,
                  },
                })
              }
              style={({ pressed }) => [
                styles.linkCard,
                pressed && styles.pressed,
              ]}>
              <View style={styles.linkCopy}>
                <Text style={styles.linkTitle}>
                  {product.manufacturing?.product_name || 'Manufacturing Run'}
                </Text>
                <Text style={styles.linkSub}>
                  {product.manufacturing?.manufacturing_id ??
                    product.manufacturing_record}{' '}
                  ·{' '}
                  {product.manufacturing?.process_date
                    ? formatDate(product.manufacturing.process_date)
                    : ''}
                </Text>
              </View>
              <ChevronRight color={Palette.forest} size={16} />
            </Pressable>
          </Card>

          <Card
            subtitle="Tap any source batch to inspect origin and lab results"
            title="Source herb batches">
            {product.source_batches.length === 0 ? (
              <EmptyState
                badge="No data found"
                compact
                message="No source batches are linked to this product."
                title="No source batches"
                variant="batch"
              />
            ) : (
              <View style={styles.sourceList}>
                {product.source_batches.map((src) => (
                  <Pressable
                    key={src.batch_id}
                    onPress={() =>
                      router.push({
                        pathname: '/batch/[batchId]',
                        params: { batchId: src.batch_id },
                      })
                    }
                    style={({ pressed }) => [
                      styles.linkCard,
                      pressed && styles.pressed,
                    ]}>
                    <View style={styles.linkCopy}>
                      <Text style={styles.linkTitle}>{src.herb_name}</Text>
                      <Text style={styles.linkSub}>
                        {src.batch_id} ·{' '}
                        {[src.village, src.district, src.state]
                          .filter(Boolean)
                          .join(', ')}
                      </Text>
                    </View>
                    <ChevronRight color={Palette.forest} size={16} />
                  </Pressable>
                ))}
              </View>
            )}
          </Card>
        </>
      )}
      {previewModal}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  footerBtn: {
    flex: 1,
    minWidth: 0,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  imageActions: {
    marginTop: 12,
  },
  productImage: {
    width: 80,
    height: 80,
    flexShrink: 0,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.white,
  },
  heroMeta: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  heroTitle: {
    color: Palette.forest,
    fontSize: 18,
    fontWeight: '700',
  },
  heroSub: {
    color: Palette.muted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  regenBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
  },
  qrCenter: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  qrImage: {
    width: 176,
    height: 176,
    borderRadius: Radii.md,
    backgroundColor: Palette.white,
  },
  sourceList: {
    gap: 10,
  },
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surfaceMuted,
  },
  pressed: {
    backgroundColor: Palette.surfaceTint,
  },
  linkCopy: {
    flex: 1,
    gap: 2,
  },
  linkTitle: {
    color: Palette.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  linkSub: {
    color: Palette.muted,
    fontSize: 12,
  },
});
