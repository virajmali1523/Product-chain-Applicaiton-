import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Camera, ShieldCheck } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { productApi } from '@/api';
import type { BatchHistoryEvent } from '@/api/farmer';
import type { ProductVerification } from '@/api/types';
import { DetailHeader } from '@/components/DetailHeader';
import {
  FileActionPair,
  FileAttachmentRow,
  useFileActions,
} from '@/components/FileAttachmentRow';
import { QrCodeView } from '@/components/QrCodeView';
import { TraceabilityGraph } from '@/components/TraceabilityGraph';
import {
  Button,
  Card,
  EmptyState,
  KeyValueRow,
  PageHeader,
  ScreenLayout,
  StatusBadge,
  VerificationSkeleton,
} from '@/components/ui';
import { formatStatusLabel } from '@/constants/status';
import { Palette, Radii } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';
import { formatDate, getPublicVerificationUrl } from '@/utils/format';

function buildVerificationEvents(data: ProductVerification): BatchHistoryEvent[] {
  const events: BatchHistoryEvent[] = [];

  data.input_herb_batches.forEach((herb) => {
    events.push({
      event_type: 'BATCH_REGISTERED',
      event_id: herb.batch_id,
      batch_identifier: herb.batch_id,
      herb_name: herb.herb_name,
      botanical_name: herb.botanical_name,
      quantity: herb.quantity_used,
      unit: herb.unit,
      village: herb.origin.village,
      district: herb.origin.district,
      state: herb.origin.state,
      collection_date: herb.origin.collection_date,
      status: 'REGISTERED',
    });

    herb.transfer_history.forEach((tr) => {
      events.push({
        event_type: 'TRANSFER',
        event_id: tr.event_id,
        status: tr.status,
        transfer_date: tr.transfer_date,
        transfer_location: tr.transfer_location,
        from_party_name: tr.from_name,
        from_role: tr.from_role,
        to_party_name: tr.to_name,
        to_role: tr.to_role,
        remarks: tr.remarks,
      });
    });

    if (herb.lab_reports && herb.lab_reports.length > 0) {
      herb.lab_reports.forEach((report) => {
        events.push({
          event_type: 'LAB_TEST',
          event_id: report.test_id,
          test_id: report.test_id,
          lab_name: report.laboratory_name,
          test_type: report.test_type,
          test_date: report.test_date,
          test_result: report.test_result,
          result_summary: report.result_summary,
          status: report.status,
          measurements: report.measurements,
        });
      });
    } else if (herb.laboratory_test_status || herb.laboratory_name) {
      events.push({
        event_type: 'LAB_TEST',
        event_id: `${herb.batch_id}-lab`,
        lab_name: herb.laboratory_name ?? undefined,
        test_type: herb.test_type ?? undefined,
        test_date: herb.test_date ?? undefined,
        test_result: herb.test_result ?? undefined,
        result_summary: herb.result_summary ?? undefined,
        status: herb.laboratory_test_status ?? 'APPROVED',
        measurements: herb.lab_measurements,
      });
    }
  });

  events.push({
    event_type: 'MANUFACTURING',
    event_id: data.product.batch_number,
    factory_name: data.product.manufacturer_name,
    product_name: data.product.product_name,
    manufacturing_date: data.manufacturing.process_date,
    output_quantity: data.manufacturing.output_quantity,
    unit: data.manufacturing.unit,
    facility_line: data.manufacturing.facility_line,
    standard_operating_procedure:
      data.manufacturing.standard_operating_procedure,
    solvent_method: data.manufacturing.solvent_method,
    notes: data.manufacturing.process_description,
    status: 'COMPLETED',
  });

  events.push({
    event_type: 'PRODUCT',
    event_id: data.product.product_id,
    product_name: data.product.product_name,
    batch_number: data.product.batch_number,
    manufacture_date: data.product.manufacture_date,
    expiry_date: data.product.expiry_date ?? undefined,
    qr_reference: data.product.qr_reference,
    verification_url: data.product.verification_url,
    status: data.verification_status,
  });

  return events;
}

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
          action={
            <Button
              iconLeft={<Camera color={Palette.ink} size={15} />}
              onPress={() => router.replace('/scan')}
              variant="secondary">
              Scan product QR code
            </Button>
          }
          badge="No data found"
          message="Scan a QR code or enter its product code to view the traceability record."
          title="Missing product code"
          variant="qr"
        />
      ) : query.isLoading || query.isFetching ? (
        <VerificationSkeleton />
      ) : query.error || !query.data ? (
        <EmptyState
          action={
            <Button
              iconLeft={<Camera color={Palette.ink} size={15} />}
              onPress={() => router.replace('/scan')}
              variant="secondary">
              Scan another product
            </Button>
          }
          badge="No data found"
          message="No verified product matches this product code or QR reference."
          title="Product record not found"
          variant="notFound"
        />
      ) : (
        <VerificationRecord
          reference={decodedReference}
          verification={query.data}
        />
      )}

      <Text style={styles.disclaimer}>
        This record displays verified harvest, testing, and production data
        supplied by MoolTrace participants.
      </Text>
    </ScreenLayout>
  );
}

function resolvePublicCertificateTargets(
  qrReference: string,
  batch: ProductVerification['input_herb_batches'][number],
): { key: string; title: string; subtitle?: string; url: string }[] {
  const seen = new Set<string>();
  const targets: { key: string; title: string; subtitle?: string; url: string }[] =
    [];

  const add = (url: string, key: string, title: string, subtitle?: string) => {
    const clean = url.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    targets.push({ key, title, subtitle, url: clean });
  };

  if (batch.lab_reports && batch.lab_reports.length > 0) {
    batch.lab_reports.forEach((report, idx) => {
      if (!report.certificate_available) return;
      const fallbackUrl =
        qrReference && report.test_id
          ? `/api/products/verify/${encodeURIComponent(qrReference)}/certificates/${encodeURIComponent(report.test_id)}/`
          : '';
      const url = report.certificate_url?.trim() || fallbackUrl;
      if (url) {
        add(
          url,
          `verify-cert-${batch.batch_id}-${report.test_id || idx}`,
          report.test_type
            ? `${report.test_type} Certificate`
            : 'Laboratory Certificate',
          report.test_date ? `Tested ${formatDate(report.test_date)}` : undefined,
        );
      }
    });
  }

  if (batch.certificate_available && batch.certificate_url?.trim()) {
    add(
      batch.certificate_url.trim(),
      `verify-cert-${batch.batch_id}`,
      'Laboratory Certificate',
      batch.laboratory_name ?? undefined,
    );
  }

  return targets;
}

function VerificationRecord({
  reference,
  verification,
}: {
  reference: string;
  verification: ProductVerification;
}) {
  const { product, manufacturing, input_herb_batches } = verification;
  const qrValue =
    product.verification_url?.trim() ||
    getPublicVerificationUrl(product.qr_reference || reference);
  const {
    isViewing,
    isDownloading,
    viewFile,
    downloadFile,
    previewModal,
  } = useFileActions();

  return (
    <View style={styles.contentStack}>
      <Card glass style={styles.heroCard}>
        <View style={styles.heroContent}>
          {product.product_image_url ? (
            <Pressable
              accessibilityLabel="View product image"
              onPress={() =>
                void viewFile({
                  key: `verify-prod-${product.product_id}`,
                  urlOrPath: product.product_image_url!,
                  filename: `${product.batch_number}-product.jpg`,
                  mimeType: 'image/jpeg',
                })
              }>
              <Image
                contentFit="cover"
                source={{ uri: product.product_image_url }}
                style={styles.productImage}
              />
            </Pressable>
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
        {product.product_image_url ? (
          <View style={styles.heroImageActions}>
            <FileActionPair
              compact
              downloadLabel="Download image"
              downloading={isDownloading(`verify-prod-${product.product_id}`)}
              onDownload={() =>
                void downloadFile({
                  key: `verify-prod-${product.product_id}`,
                  urlOrPath: product.product_image_url!,
                  filename: `${product.batch_number}-product.jpg`,
                  mimeType: 'image/jpeg',
                })
              }
              onView={() =>
                void viewFile({
                  key: `verify-prod-${product.product_id}`,
                  urlOrPath: product.product_image_url!,
                  filename: `${product.batch_number}-product.jpg`,
                  mimeType: 'image/jpeg',
                })
              }
              viewLabel="View image"
              viewing={isViewing(`verify-prod-${product.product_id}`)}
            />
          </View>
        ) : null}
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
        {manufacturing.facility_line ? (
          <KeyValueRow
            label="Facility line"
            value={manufacturing.facility_line}
          />
        ) : null}
        {manufacturing.standard_operating_procedure ? (
          <KeyValueRow
            label="Standard operating procedure"
            value={manufacturing.standard_operating_procedure}
          />
        ) : null}
        {manufacturing.solvent_method ? (
          <KeyValueRow
            label="Solvent / extraction method"
            value={manufacturing.solvent_method}
          />
        ) : null}
        {product.expiry_date ? (
          <KeyValueRow
            label="Expiry date"
            value={formatDate(product.expiry_date)}
          />
        ) : null}
        <KeyValueRow
          isLast
          label="Recorded output"
          value={`${manufacturing.output_quantity} ${manufacturing.unit}`}
        />
      </Card>

      <Card
        subtitle="Verification code encoded from public product URL"
        title="Verification QR code">
        <View style={styles.qrWrap}>
          <QrCodeView size={156} value={qrValue} />
        </View>
      </Card>

      <Card
        subtitle="Tap any node to inspect custody transfers, lab assays, and manufacturing metadata"
        title="Interactive traceability graph">
        <TraceabilityGraph events={buildVerificationEvents(verification)} />
      </Card>

      <View style={styles.lineageHeader}>
        <Text style={styles.eyebrow}>Product lineage</Text>
        <Text style={styles.lineageTitle}>Input batches & quality records</Text>
      </View>

      {input_herb_batches.length === 0 ? (
        <EmptyState
          badge="No data found"
          compact
          message="No source herb batches are linked to this product yet."
          title="No source batches listed"
          variant="batch"
        />
      ) : (
        input_herb_batches.map((batch) => {
          const origin =
            [batch.origin.village, batch.origin.district, batch.origin.state]
              .filter(Boolean)
              .join(', ') || 'Not recorded';
          const certTargets = resolvePublicCertificateTargets(
            product.qr_reference || reference,
            batch,
          );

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
                  batch.transfer_history.length === 0 &&
                  !batch.field_evidence?.length &&
                  certTargets.length === 0 &&
                  !batch.test_type
                }
                label="Certificate"
                value={
                  batch.certificate_available
                    ? 'Verified & held on file'
                    : 'Not available'
                }
              />

              {certTargets.length > 0 ? (
                <View style={styles.subsection}>
                  <Text style={styles.subHeading}>Laboratory certificates</Text>
                  {certTargets.map((cert) => (
                    <FileAttachmentRow
                      downloading={isDownloading(cert.key)}
                      filename={`lab-certificate-${batch.batch_id}.pdf`}
                      key={cert.key}
                      mimeType="application/pdf"
                      onDownload={() =>
                        void downloadFile({
                          key: cert.key,
                          urlOrPath: cert.url,
                          filename: `lab-certificate-${batch.batch_id}.pdf`,
                          mimeType: 'application/pdf',
                        })
                      }
                      onView={() =>
                        void viewFile({
                          key: cert.key,
                          urlOrPath: cert.url,
                          filename: `lab-certificate-${batch.batch_id}.pdf`,
                          mimeType: 'application/pdf',
                        })
                      }
                      subtitle={cert.subtitle}
                      title={cert.title}
                      viewing={isViewing(cert.key)}
                    />
                  ))}
                </View>
              ) : null}

              {batch.test_type ||
              batch.test_date ||
              batch.test_result ||
              batch.result_summary ? (
                <View style={styles.subsection}>
                  <Text style={styles.subHeading}>Laboratory report summary</Text>
                  {batch.test_type ? (
                    <KeyValueRow label="Test type" value={batch.test_type} />
                  ) : null}
                  {batch.test_date ? (
                    <KeyValueRow
                      label="Test date"
                      value={formatDate(batch.test_date)}
                    />
                  ) : null}
                  {batch.test_result ? (
                    <KeyValueRow label="Result" value={batch.test_result} />
                  ) : null}
                  {batch.result_summary ? (
                    <KeyValueRow
                      isLast
                      label="Summary"
                      value={batch.result_summary}
                    />
                  ) : null}
                </View>
              ) : null}

              {batch.field_evidence && batch.field_evidence.length > 0 ? (
                <View style={styles.subsection}>
                  <Text style={styles.subHeading}>Field evidence</Text>
                  {batch.field_evidence.map((ev) => {
                    const key = `verify-ev-${ev.evidence_id}`;
                    const target = {
                      key,
                      urlOrPath: ev.file,
                      filename: ev.label || undefined,
                      mimeType:
                        ev.kind === 'PHOTO' ? 'image/jpeg' : undefined,
                    };
                    return (
                      <FileAttachmentRow
                        downloading={isDownloading(key)}
                        filename={ev.label || undefined}
                        key={ev.evidence_id}
                        kind={ev.kind}
                        mimeType={
                          ev.kind === 'PHOTO' ? 'image/jpeg' : undefined
                        }
                        onDownload={() => void downloadFile(target)}
                        onView={() => void viewFile(target)}
                        subtitle={
                          ev.created_at
                            ? `Uploaded ${formatDate(ev.created_at.slice(0, 10))}`
                            : undefined
                        }
                        title={ev.label || ev.kind}
                        viewing={isViewing(key)}
                      />
                    );
                  })}
                </View>
              ) : null}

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
                  <EmptyState
                    badge="No history"
                    compact
                    message="Custody transfers will appear once this batch moves across participants."
                    title="No custody transfers yet"
                    variant="transfer"
                  />
                ) : (
                  batch.transfer_history.map((transfer) => (
                    <View key={transfer.event_id} style={styles.transferRow}>
                      <StatusBadge value={transfer.status} />
                      <View style={styles.transferCopy}>
                        <Text style={styles.transferDate}>
                          {transfer.from_name || transfer.to_name
                            ? `${transfer.from_name || 'Sender'}${transfer.from_role ? ` (${formatStatusLabel(transfer.from_role)})` : ''} → ${transfer.to_name || 'Recipient'}${transfer.to_role ? ` (${formatStatusLabel(transfer.to_role)})` : ''}`
                            : formatDate(transfer.transfer_date)}
                        </Text>
                        <Text style={styles.transferLoc}>
                          {formatDate(transfer.transfer_date)} ·{' '}
                          {transfer.transfer_location ||
                            'Location not recorded'}
                          {transfer.remarks ? ` · ${transfer.remarks}` : ''}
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
      {previewModal}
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
  heroImageActions: {
    marginTop: 12,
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
  qrWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  evidenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: Radii.md,
    backgroundColor: Palette.surfaceMuted,
    borderWidth: 1,
    borderColor: Palette.borderLight,
  },
  evidenceLabel: {
    flex: 1,
    color: Palette.forest,
    fontSize: 12,
    fontWeight: '600',
  },
});
