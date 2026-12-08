import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowRight,
  FileCheck2,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { farmerApi, getApiErrorMessage, labApi } from '@/api';
import type { LabMeasurement, LabTest, NativeUploadFile } from '@/api/types';
import { DetailHeader } from '@/components/DetailHeader';
import { FileActionPair, useFileActions } from '@/components/FileAttachmentRow';
import { useToast } from '@/components/ToastProvider';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  InlineCardSkeleton,
  InlineSuccess,
  KeyValueRow,
  LabTestDetailSkeleton,
  PageHeader,
  ScreenLayout,
  SelectField,
  StatusBadge,
} from '@/components/ui';
import { formatStatusLabel } from '@/constants/status';
import { Palette, Radii } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';
import { formatDate } from '@/utils/format';
import { documentAssetToUpload } from '@/utils/media';

interface MeasurementDraft {
  analyte: string;
  method: string;
  result_value: string;
  numeric_value: string;
  unit: string;
  threshold: string;
  verdict: LabMeasurement['verdict'];
}

const EMPTY_MEASUREMENT: MeasurementDraft = {
  analyte: '',
  method: '',
  result_value: '',
  numeric_value: '',
  unit: '',
  threshold: '',
  verdict: 'INCONCLUSIVE',
};

function initialMeasurements(test: LabTest): MeasurementDraft[] {
  if (!test.measurements.length) return [{ ...EMPTY_MEASUREMENT }];
  return test.measurements.map((m) => ({
    analyte: m.analyte,
    method: m.method,
    result_value: m.result_value,
    numeric_value: m.numeric_value ?? '',
    unit: m.unit,
    threshold: m.threshold,
    verdict: m.verdict,
  }));
}

export default function LabTestDetailScreen() {
  const { testId = '' } = useLocalSearchParams<{ testId?: string }>();
  const decodedId = decodeURIComponent(testId);

  const testQuery = useQuery({
    queryKey: ['lab', 'test', decodedId],
    queryFn: () => labApi.test(decodedId),
    enabled: Boolean(decodedId),
  });

  const test = testQuery.data;

  const batchHistory = useQuery({
    queryKey: ['lab', 'batch-history', test?.batch_id],
    queryFn: () => farmerApi.history(test?.batch_id ?? ''),
    enabled: Boolean(test?.batch_id),
  });

  useFocusRefetch(() => {
    void testQuery.refetch();
    if (test?.batch_id) void batchHistory.refetch();
  }, Boolean(decodedId));

  if (testQuery.isLoading || testQuery.isFetching) {
    return (
      <ScreenLayout header={<DetailHeader title="Laboratory Test" />}>
        <LabTestDetailSkeleton />
      </ScreenLayout>
    );
  }

  if (testQuery.error || !test) {
    return (
      <ScreenLayout header={<DetailHeader title="Laboratory Test" />}>
        <EmptyState
          action={
            <Button
              onPress={() =>
                testQuery.error ? void testQuery.refetch() : router.back()
              }
              variant="secondary">
              {testQuery.error ? 'Refresh' : 'Go back'}
            </Button>
          }
          badge="No data found"
          message="This test assignment could not be found or is no longer available."
          title="Laboratory test not found"
          variant="notFound"
        />
      </ScreenLayout>
    );
  }

  return (
    <LabTestDetailContent
      batch={batchHistory.data?.batch}
      batchHistoryError={batchHistory.error}
      batchHistoryLoading={batchHistory.isLoading || batchHistory.isFetching}
      key={`${test.test_id}-${test.status}-${test.measurements.length}-${test.test_result}`}
      onRefresh={() => {
        void testQuery.refetch();
        void batchHistory.refetch();
      }}
      onRetryHistory={() => void batchHistory.refetch()}
      refreshing={testQuery.isRefetching || batchHistory.isRefetching}
      test={test}
    />
  );
}

function LabTestDetailContent({
  test,
  batch,
  batchHistoryLoading,
  batchHistoryError,
  refreshing,
  onRefresh,
  onRetryHistory,
}: {
  test: LabTest;
  batch?: import('@/api/types').HerbBatch;
  batchHistoryLoading: boolean;
  batchHistoryError: unknown;
  refreshing: boolean;
  onRefresh: () => void;
  onRetryHistory: () => void;
}) {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [measurements, setMeasurements] = useState<MeasurementDraft[]>(() =>
    initialMeasurements(test),
  );
  const [testResult, setTestResult] = useState(test.test_result);
  const [summary, setSummary] = useState(test.result_summary);
  const [remarks, setRemarks] = useState(test.remarks);
  const [certificateName, setCertificateName] = useState('');
  const [certificateFile, setCertificateFile] = useState<
    NativeUploadFile | File | undefined
  >();
  const [message, setMessage] = useState('');
  const {
    isViewing,
    isDownloading,
    viewFile,
    downloadFile,
    previewModal,
  } = useFileActions((errMsg) => setMessage(errMsg));
  const [pendingDecision, setPendingDecision] = useState<
    'approve' | 'reject' | null
  >(null);

  const saveResult = useMutation({
    mutationFn: () => {
      const hasIncompleteRow = measurements.some((item) => {
        const hasAnalyte = Boolean(item.analyte.trim());
        const hasResult = Boolean(item.result_value.trim());
        return (hasAnalyte || hasResult) && !(hasAnalyte && hasResult);
      });
      if (hasIncompleteRow) {
        throw new Error(
          'Complete both Analyte and Result for each measurement row, or remove incomplete rows.',
        );
      }

      const cleanMeasurements: LabMeasurement[] = measurements
        .filter((item) => item.analyte.trim() && item.result_value.trim())
        .map((item) => ({
          analyte: item.analyte.trim(),
          method: item.method.trim(),
          result_value: item.result_value.trim(),
          numeric_value: item.numeric_value.trim() || null,
          unit: item.unit.trim(),
          threshold: item.threshold.trim(),
          verdict: item.verdict,
        }));
      if (!testResult.trim() && cleanMeasurements.length === 0) {
        throw new Error(
          'Enter a test result or at least one complete lab test parameter.',
        );
      }
      return labApi.submitResult({
        test_id: test.test_id,
        test_result: testResult.trim(),
        result_summary: summary.trim(),
        remarks: remarks.trim(),
        measurements: cleanMeasurements,
        certificate_file: certificateFile,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['lab'] });
      onRefresh();
      notify('Test results saved.');
      setMessage('');
    },
    onError: (error) => setMessage(getApiErrorMessage(error)),
  });

  const decision = useMutation({
    mutationFn: async (accepted: boolean) => {
      if (!accepted && !remarks.trim()) {
        throw new Error('Enter rejection remarks before rejecting this batch.');
      }
      return accepted
        ? labApi.approve(test.test_id, remarks.trim())
        : labApi.reject(test.test_id, remarks.trim());
    },
    onSuccess: async (_res, accepted) => {
      await queryClient.invalidateQueries({ queryKey: ['lab'] });
      notify(
        accepted
          ? 'Lab test approved and batch status updated.'
          : 'Lab test rejected and batch status updated.',
      );
      router.replace('/(lab)/(tabs)/requests');
    },
    onError: (error) => setMessage(getApiErrorMessage(error)),
  });

  const pickCertificate = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    setCertificateFile(documentAssetToUpload(asset));
    setCertificateName(asset.name);
  };

  const certTarget = {
    key: `lab-cert-${test.test_id}`,
    urlOrPath:
      test.certificate_url?.trim() ||
      `/api/private/lab-tests/${encodeURIComponent(test.test_id)}/certificate/`,
    filename: `lab-certificate-${test.test_id}.pdf`,
    mimeType: 'application/pdf',
  };

  const updateRow = <K extends keyof MeasurementDraft>(
    index: number,
    key: K,
    value: MeasurementDraft[K],
  ) => {
    setMeasurements((rows) =>
      rows.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row,
      ),
    );
  };

  const canProcess = ['PENDING', 'UNDER_TESTING'].includes(test.status);
  const hasSavedResults = Boolean(
    test.test_result?.trim() || test.measurements.length,
  );

  return (
    <>
      <ScreenLayout
        footer={
          canProcess ? (
            <View style={styles.footerStack}>
              <Button
                fullWidth
                iconRight={<ArrowRight color={Palette.white} size={15} />}
                loading={saveResult.isPending}
                onPress={() => {
                  setMessage('');
                  saveResult.mutate();
                }}>
                {saveResult.isPending ? 'Saving results…' : 'Save test results'}
              </Button>
              <View style={styles.decisionRow}>
                <Button
                  disabled={decision.isPending}
                  iconLeft={<X color={Palette.red} size={15} />}
                  onPress={() => {
                    if (!remarks.trim()) {
                      setMessage(
                        'Enter rejection remarks in Lab remarks before rejecting this batch.',
                      );
                      notify('Rejection remarks are required.', 'error');
                      return;
                    }
                    setMessage('');
                    setPendingDecision('reject');
                  }}
                  style={styles.rejectBtn}
                  variant="danger">
                  Reject batch
                </Button>
                {test.status === 'UNDER_TESTING' ? (
                  <Button
                    disabled={decision.isPending || !hasSavedResults}
                    iconLeft={<ShieldCheck color={Palette.white} size={15} />}
                    loading={decision.isPending}
                    onPress={() => setPendingDecision('approve')}
                    style={styles.approveBtn}>
                    Approve results
                  </Button>
                ) : null}
              </View>
            </View>
          ) : undefined
        }
        header={
          <DetailHeader
            status={test.status}
            subtitle={test.batch_id ?? test.test_id}
            title={test.herb_name ?? 'Laboratory Test'}
          />
        }
        onRefresh={onRefresh}
        refreshing={refreshing}>
        <PageHeader
          description={`${test.batch_id ?? `Batch ${test.batch}`} · ${test.test_type}`}
          eyebrow="Test processing & submission"
          title={test.herb_name ?? 'Laboratory test'}
        />

        <Card
          subtitle="Source harvest and origin details"
          title="Batch provenance">
          {batchHistoryLoading ? (
            <InlineCardSkeleton rows={5} />
          ) : batchHistoryError || !batch ? (
            <EmptyState
              action={
                <Button onPress={onRetryHistory} variant="secondary">
                  Refresh
                </Button>
              }
              badge="No data found"
              compact
              message="Provenance details are not available right now."
              title="Batch provenance unavailable"
              variant="batch"
            />
          ) : (
            <>
              <KeyValueRow label="Batch identifier" value={batch.batch_id} />
              <KeyValueRow label="Herb" value={batch.herb_name} />
              <KeyValueRow label="Botanical name" value={batch.botanical_name} />
              <KeyValueRow label="Plant part" value={batch.plant_part || '—'} />
              <KeyValueRow
                label="Harvested"
                value={formatDate(batch.collection_date)}
              />
              <KeyValueRow
                label="Origin"
                value={
                  [batch.village, batch.district, batch.state]
                    .filter(Boolean)
                    .join(', ') || '—'
                }
              />
              <KeyValueRow
                isLast
                label="Current batch status"
                value={formatStatusLabel(batch.status)}
              />
            </>
          )}
        </Card>

        <Card
          subtitle="Parameters already stored for this test"
          title="Recorded lab parameters">
          {test.measurements.length === 0 ? (
            <EmptyState
              badge="No parameters"
              compact
              message="Add validated parameters in the test result form below."
              title="No parameters recorded"
              variant="lab"
            />
          ) : (
            <View style={styles.measurementList}>
              {test.measurements.map((m, idx) => (
                <View
                  key={m.measurement_id ?? `${m.analyte}-${idx}`}
                  style={styles.savedRow}>
                  <View style={styles.savedCopy}>
                    <Text style={styles.savedAnalyte}>{m.analyte}</Text>
                    <Text style={styles.savedMeta}>
                      {m.method || 'Standard method'} · {m.result_value}{' '}
                      {m.unit}
                      {m.threshold ? ` (Threshold: ${m.threshold})` : ''}
                    </Text>
                  </View>
                  <StatusBadge value={m.verdict} />
                </View>
              ))}
            </View>
          )}
        </Card>

        <Card
          subtitle="Record observations, lab test parameters, and optional certificate."
          title="Test result">
          <View style={styles.formStack}>
            {test.certificate_available ? (
              <FileActionPair
                downloadLabel="Download"
                downloading={isDownloading(certTarget.key)}
                onDownload={() => {
                  setMessage('');
                  void downloadFile(certTarget);
                }}
                onView={() => {
                  setMessage('');
                  void viewFile(certTarget);
                }}
                viewLabel="View"
                viewing={isViewing(certTarget.key)}
              />
            ) : null}

            {canProcess ? (
              <>
                <FormField
                  label="Observed result / notes"
                  multiline
                  onChangeText={setTestResult}
                  placeholder="Optional when structured parameters are recorded…"
                  value={testResult}
                />
                <FormField
                  label="Result summary"
                  onChangeText={setSummary}
                  value={summary}
                />
                <FormField
                  label="Remarks"
                  multiline
                  onChangeText={setRemarks}
                  value={remarks}
                />

                <View style={styles.assayHeader}>
                  <View style={styles.assayTitleWrap}>
                    <Text style={styles.assayTitle}>Lab Test Parameters</Text>
                    <Text style={styles.assaySub}>
                      Enter observed values and verdict for each parameter.
                    </Text>
                  </View>
                  <Button
                    iconLeft={<Plus color={Palette.ink} size={14} />}
                    onPress={() =>
                      setMeasurements((curr) => [
                        ...curr,
                        { ...EMPTY_MEASUREMENT },
                      ])
                    }
                    style={styles.addRowBtn}
                    variant="secondary">
                    Add row
                  </Button>
                </View>

                {measurements.map((m, index) => (
                  <View key={index} style={styles.assayCard}>
                    <View style={styles.assayCardHead}>
                      <Text style={styles.assayIndex}>
                        Parameter #{index + 1}
                      </Text>
                      {measurements.length > 1 ? (
                        <Pressable
                          onPress={() =>
                            setMeasurements((curr) =>
                              curr.filter((_, rowIdx) => rowIdx !== index),
                            )
                          }
                          style={styles.removeRowBtn}>
                          <Trash2 color={Palette.red} size={14} />
                          <Text style={styles.removeRowText}>Remove</Text>
                        </Pressable>
                      ) : null}
                    </View>

                    <FormField
                      label="Analyte"
                      onChangeText={(val) => updateRow(index, 'analyte', val)}
                      placeholder="e.g. Heavy Metals (Lead)"
                      value={m.analyte}
                    />
                    <FormField
                      label="Method"
                      onChangeText={(val) => updateRow(index, 'method', val)}
                      placeholder="e.g. ICP-MS"
                      value={m.method}
                    />
                    <View style={styles.rowFields}>
                      <View style={styles.halfField}>
                        <FormField
                          label="Observed result"
                          onChangeText={(val) =>
                            updateRow(index, 'result_value', val)
                          }
                          placeholder="0.4"
                          value={m.result_value}
                        />
                      </View>
                      <View style={styles.halfField}>
                        <FormField
                          keyboardType="decimal-pad"
                          label="Numeric (opt.)"
                          onChangeText={(val) =>
                            updateRow(index, 'numeric_value', val)
                          }
                          value={m.numeric_value}
                        />
                      </View>
                    </View>
                    <View style={styles.rowFields}>
                      <View style={styles.halfField}>
                        <FormField
                          label="Unit"
                          onChangeText={(val) => updateRow(index, 'unit', val)}
                          placeholder="ppm"
                          value={m.unit}
                        />
                      </View>
                      <View style={styles.halfField}>
                        <FormField
                          label="Threshold"
                          onChangeText={(val) =>
                            updateRow(index, 'threshold', val)
                          }
                          placeholder="< 10 ppm"
                          value={m.threshold}
                        />
                      </View>
                    </View>
                    <SelectField
                      label="Verdict"
                      onSelect={(val) =>
                        updateRow(
                          index,
                          'verdict',
                          val as LabMeasurement['verdict'],
                        )
                      }
                      options={[
                        { label: 'Pass', value: 'PASS' },
                        { label: 'Fail', value: 'FAIL' },
                        { label: 'Inconclusive', value: 'INCONCLUSIVE' },
                      ]}
                      value={m.verdict}
                    />
                  </View>
                ))}

                <Pressable
                  onPress={() => void pickCertificate()}
                  style={styles.fileDrop}>
                  <FileCheck2 color={Palette.forest} size={20} />
                  <Text style={styles.fileDropTitle}>
                    {certificateName ||
                      'Choose certificate document (PDF / Image)'}
                  </Text>
                  <Text style={styles.fileDropSub}>
                    Optional. Upload only an issued laboratory certificate.
                  </Text>
                </Pressable>
              </>
            ) : null}

            {test.status === 'APPROVED' ? (
              <InlineSuccess>
                This test is approved. Quality parameters appear in public
                verification; the certificate document remains private.
              </InlineSuccess>
            ) : null}

            {message ? <ErrorState message={message} /> : null}
            {decision.error ? (
              <ErrorState message={getApiErrorMessage(decision.error)} />
            ) : null}
          </View>
        </Card>
      </ScreenLayout>

      <ConfirmDialog
        cancelLabel="Cancel"
        confirmLabel={
          pendingDecision === 'approve' ? 'Approve results' : 'Reject batch'
        }
        loading={decision.isPending}
        message={
          pendingDecision === 'approve'
            ? 'Approving marks this batch as quality-verified for manufacturing and public verification.'
            : 'Rejecting marks this batch as failed quality testing. This action cannot be undone.'
        }
        onCancel={() => setPendingDecision(null)}
        onConfirm={() => {
          const accepted = pendingDecision === 'approve';
          setPendingDecision(null);
          decision.mutate(accepted);
        }}
        title={
          pendingDecision === 'approve'
            ? 'Approve laboratory results?'
            : 'Reject this herb batch?'
        }
        tone={pendingDecision === 'approve' ? 'primary' : 'danger'}
        visible={pendingDecision !== null}
      />

      {previewModal}
    </>
  );
}

const styles = StyleSheet.create({
  measurementList: {
    gap: 8,
  },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderRadius: Radii.md,
    backgroundColor: Palette.surfaceMuted,
    borderWidth: 1,
    borderColor: Palette.borderLight,
  },
  savedCopy: {
    flex: 1,
    gap: 2,
  },
  savedAnalyte: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  savedMeta: {
    color: Palette.muted,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  formStack: {
    gap: 16,
  },
  assayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 4,
  },
  assayTitleWrap: {
    flex: 1,
    gap: 2,
  },
  assayTitle: {
    color: Palette.forest,
    fontSize: 14,
    fontWeight: '700',
  },
  assaySub: {
    color: Palette.muted,
    fontSize: 11,
  },
  addRowBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
  },
  assayCard: {
    padding: 14,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surfaceMuted,
    gap: 12,
  },
  assayCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  assayIndex: {
    color: Palette.forest,
    fontSize: 12,
    fontWeight: '700',
  },
  removeRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  removeRowText: {
    color: Palette.red,
    fontSize: 12,
    fontWeight: '600',
  },
  rowFields: {
    flexDirection: 'row',
    gap: 10,
  },
  halfField: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  fileDrop: {
    padding: 16,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#B6CBBD',
    backgroundColor: '#F8FBF8',
    alignItems: 'center',
    gap: 6,
  },
  fileDropTitle: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  fileDropSub: {
    color: Palette.muted,
    fontSize: 11,
    textAlign: 'center',
  },
  footerStack: {
    gap: 8,
  },
  decisionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  rejectBtn: {
    flex: 0.45,
    minWidth: 0,
  },
  approveBtn: {
    flex: 0.55,
    minWidth: 0,
  },
});
