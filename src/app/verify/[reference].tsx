import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Camera, ShieldCheck } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage, productApi } from '@/api';
import type { ProductVerification } from '@/api/types';
import { DetailHeader } from '@/components/DetailHeader';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  KeyValueRow,
  PageHeader,
  ScreenLayout,
  StatusBadge,
  VerificationSkeleton,
} from '@/components/ui';
import { formatStatusLabel } from '@/constants/status';
import { Palette, Radii } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';
import { formatDate } from '@/utils/format';

export default function ProductVerificationScreen() {
  const { reference = '' } = useLocalSearchParams<{ reference?: string }>();
  const decodedReference = decodeURIComponent(reference);

  const query = useQuery({
    queryKey: ['public-verification', decodedReference],
    queryFn: () => productApi.verify(decodedReference),
    enabled: Boolean(decodedReference),
    retry: false,
  });

  useFocusRefetch(() => {
    void query.refetch();
  }, Boolean(decodedReference));

  return (
    <ScreenLayout
      footer={
        <Button
          fullWidth
          iconLeft={<Camera color={Palette.white} size={16} />}
          onPress={() => router.replace('/scan')}>
          Scan another product
        </Button>
      }
      header={
        <DetailHeader
          onBack={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/scan');
            }
          }}
          status={query.data?.verification_status}
          subtitle={decodedReference ? `Code: ${decodedReference}` : undefined}
          title="Product Verification"
        />
      }
      maxWidth={680}
      onRefresh={() => void query.refetch()}
      refreshing={query.isRefetching}>
      <PageHeader
        description={`Product code: ${decodedReference || '—'}`}
        eyebrow="Verified traceability record"
        title="Product verification"
      />

      {!decodedReference ? (
        <EmptyState
          message="Scan a QR code or enter its product code to view the traceability record."
          title="Missing product code"
        />
      ) : query.isLoading || query.isFetching ? (
        <VerificationSkeleton />
      ) : query.error ? (
        <ErrorState
          message={getApiErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : query.data ? (
        <VerificationRecord verification={query.data} />
      ) : null}

      <Text style={styles.disclaimer}>
        This record displays verified harvest, testing, and production data
        supplied by MoolTrace participants.
      </Text>
    </ScreenLayout>
  );
}

function VerificationRecord({
  verification,
}: {
  verification: ProductVerification;
}) {
  const { product, manufacturing, input_herb_batches } = verification;

  return (
    <View style={styles.contentStack}>
      <Card glass style={styles.heroCard}>
        <View style={styles.heroContent}>
          {product.product_image_url ? (
            <Image
              contentFit="cover"
              source={{ uri: product.product_image_url }}
              style={styles.productImage}
            />
          ) : null}
          <View style={styles.heroMeta}>
            <StatusBadge value={verification.verification_status} />
            <Text style={styles.productName}>{product.product_name}</Text>
            <Text style={styles.productSub}>
              {product.product_type} · Batch {product.batch_number}
            </Text>
            <View style={styles.manufacturerRow}>
              <ShieldCheck color={Palette.forest} size={15} />
              <Text style={styles.manufacturerText}>
                Manufactured by {product.manufacturer_name}
              </Text>
            </View>
            <Text style={styles.metaLine}>
              Manufactured {formatDate(product.manufacture_date)} ·{' '}
              {formatStatusLabel(product.status)}
            </Text>
          </View>
        </View>
      </Card>

      <Card subtitle="Recorded manufacturing run details" title="Production summary">
        <KeyValueRow
          label="Process date"
          value={formatDate(manufacturing.process_date)}
        />
        <KeyValueRow
          label="Process description"
          value={manufacturing.process_description}
        />
        <KeyValueRow
          isLast
          label="Recorded output"
          value={`${manufacturing.output_quantity} ${manufacturing.unit}`}
        />
      </Card>

      <View style={styles.lineageHeader}>
        <Text style={styles.eyebrow}>Product lineage</Text>
        <Text style={styles.lineageTitle}>Input batches & quality records</Text>
      </View>

      {input_herb_batches.length === 0 ? (
        <EmptyState
          message="No source herb batches are linked to this product yet."
          title="No source batches listed"
        />
      ) : (
        input_herb_batches.map((batch) => {
          const origin =
            [batch.origin.village, batch.origin.district, batch.origin.state]
              .filter(Boolean)
              .join(', ') || 'Not recorded';

          return (
            <Card
              key={batch.batch_id}
              subtitle={batch.botanical_name}
              title={`${batch.herb_name} · ${batch.batch_id}`}>
              <KeyValueRow
                label="Input amount"
                value={`${batch.quantity_used} ${batch.unit}`}
              />
              <KeyValueRow label="Harvest origin" value={origin} />
              <KeyValueRow
                label="Harvest date"
                value={formatDate(batch.origin.collection_date)}
              />
              <KeyValueRow
                label="Laboratory status"
                value={
                  batch.laboratory_test_status
                    ? formatStatusLabel(batch.laboratory_test_status)
                    : 'No approved test recorded'
                }
              />
              <KeyValueRow
                label="Laboratory"
                value={batch.laboratory_name ?? 'Not available'}
              />
              <KeyValueRow
                isLast={
                  batch.lab_measurements.length === 0 &&
                  batch.transfer_history.length === 0
                }
                label="Certificate"
                value={
                  batch.certificate_available
                    ? 'Verified & held on file'
                    : 'Not available'
                }
              />

              {batch.lab_measurements.length > 0 ? (
                <View style={styles.subsection}>
                  <Text style={styles.subHeading}>Lab test parameters</Text>
                  {batch.lab_measurements.map((m, idx) => (
                    <View
                      key={`${m.analyte}-${idx}`}
                      style={styles.measurementRow}>
                      <View style={styles.measurementCopy}>
                        <Text style={styles.measurementAnalyte}>{m.analyte}</Text>
                        <Text style={styles.measurementSub}>
                          {m.method || 'Standard method'} · Result:{' '}
                          {m.result_value} {m.unit}
                          {m.threshold ? ` (Limit: ${m.threshold})` : ''}
                        </Text>
                      </View>
                      <StatusBadge value={m.verdict} />
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.subsection}>
                <Text style={styles.subHeading}>Custody transfers</Text>
                {batch.transfer_history.length === 0 ? (
                  <Text style={styles.mutedNote}>
                    No custody transfers recorded yet.
                  </Text>
                ) : (
                  batch.transfer_history.map((transfer) => (
                    <View key={transfer.event_id} style={styles.transferRow}>
                      <StatusBadge value={transfer.status} />
                      <View style={styles.transferCopy}>
                        <Text style={styles.transferDate}>
                          {formatDate(transfer.transfer_date)}
                        </Text>
                        <Text style={styles.transferLoc}>
                          {transfer.transfer_location || 'Location not recorded'}
                        </Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            </Card>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  contentStack: {
    gap: 16,
  },
  heroCard: {
    borderColor: '#D6E9DB',
    backgroundColor: '#F5FBF7',
  },
  heroContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  productImage: {
    width: 88,
    height: 88,
    flexShrink: 0,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.white,
  },
  heroMeta: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  productName: {
    color: Palette.forest,
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  productSub: {
    color: Palette.muted,
    fontSize: 12,
  },
  manufacturerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  manufacturerText: {
    color: Palette.forest,
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  metaLine: {
    color: Palette.muted,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  lineageHeader: {
    gap: 3,
    marginTop: 4,
  },
  eyebrow: {
    color: Palette.sage,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  lineageTitle: {
    color: Palette.forest,
    fontSize: 17,
    fontWeight: '700',
  },
  subsection: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Palette.borderLight,
    gap: 10,
  },
  subHeading: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '700',
  },
  measurementRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderRadius: Radii.md,
    backgroundColor: Palette.surfaceMuted,
    borderWidth: 1,
    borderColor: Palette.borderLight,
  },
  measurementCopy: {
    flex: 1,
    minWidth: 120,
    gap: 2,
  },
  measurementAnalyte: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  measurementSub: {
    color: Palette.muted,
    fontSize: 11,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  transferRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderLight,
  },
  transferCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  transferDate: {
    color: Palette.ink,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  transferLoc: {
    color: Palette.muted,
    fontSize: 11,
  },
  mutedNote: {
    color: Palette.muted,
    fontSize: 12,
  },
  disclaimer: {
    color: '#8793A1',
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 4,
  },
});
