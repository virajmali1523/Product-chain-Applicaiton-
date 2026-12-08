import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import {
  ArrowRight,
  Beaker,
  Edit3,
  FileText,
  Save,
  Truck,
  UploadCloud,
  X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import {
  collectorApi,
  farmerApi,
  getApiErrorMessage,
  labApi,
  participantsApi,
  type BatchInput,
} from '@/api';
import type { HerbBatch } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { DetailHeader } from '@/components/DetailHeader';
import {
  FileActionPair,
  FileAttachmentRow,
  useFileActions,
} from '@/components/FileAttachmentRow';
import { AppKeyboardAwareScrollView } from '@/components/KeyboardShell';
import { useToast } from '@/components/ToastProvider';
import { TraceabilityGraph } from '@/components/TraceabilityGraph';
import {
  BatchDetailSkeleton,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  InlineCardSkeleton,
  InlineEvidenceSkeleton,
  InlineNotice,
  KeyValueRow,
  ModalSafeView,
  PageHeader,
  ScreenLayout,
  SelectField,
  SkeletonFormFields,
  StatusBadge,
  SwitchField,
} from '@/components/ui';
import { formatStatusLabel } from '@/constants/status';
import { Palette, Radii } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';
import { getGrantedDeviceLocation } from '@/utils/deviceLocation';
import { formatDate, formatQuantity } from '@/utils/format';
import { documentAssetToUpload, imageAssetToUpload } from '@/utils/media';

const editBatchSchema = z.object({
  herb_name: z.string().trim().min(2, 'Enter the herb name.'),
  botanical_name: z.string().trim().min(2, 'Enter the botanical name.'),
  plant_part: z.string(),
  cultivar: z.string(),
  quality_grade: z.string(),
  quantity: z
    .string()
    .refine((val) => Number(val) > 0, 'Quantity must be greater than zero.'),
  unit: z.string().min(1, 'Enter a unit.'),
  source_type: z.enum(['CULTIVATED', 'WILD_COLLECTED']),
  collection_date: z.string().min(1, 'Enter a harvest date.'),
  collection_time: z.string(),
  collection_address: z.string().min(2, 'Enter the origin address.'),
  village: z.string().min(1, 'Enter the village.'),
  district: z.string().min(1, 'Enter the district.'),
  state: z.string().min(1, 'Enter the state.'),
  packaging_details: z.string(),
  description: z.string(),
  drying_notes: z.string(),
  gacp_attested: z.boolean(),
  remarks: z.string(),
});

type EditBatchValues = z.infer<typeof editBatchSchema>;

/**
 * Shared Batch Detail screen supporting:
 * - mode="farmer": full farmer actions (Edit registered batch, upload evidence, request lab test, transfer to collector)
 * - mode="readonly": Collector & Factory provenance inspection, lab results & certificate access, traceability timeline
 */
export function BatchDetailView({
  batchId,
  mode = 'readonly',
}: {
  batchId: string;
  mode?: 'farmer' | 'readonly';
}) {
  const { user } = useAuth();
  const { notify } = useToast();
  const [actionMode, setActionMode] = useState<'lab' | 'transfer' | null>(null);
  const [editingBatch, setEditingBatch] = useState(false);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const {
    isViewing,
    isDownloading,
    viewFile,
    downloadFile,
    previewModal,
  } = useFileActions();

  const historyQuery = useQuery({
    queryKey: ['batch', 'history', batchId],
    queryFn: () => farmerApi.history(batchId),
    enabled: Boolean(batchId),
  });

  const farmerBatchQuery = useQuery({
    queryKey: ['farmer', 'batch', batchId],
    queryFn: () => farmerApi.batch(batchId),
    enabled: Boolean(batchId && mode === 'farmer'),
  });

  const evidenceQuery = useQuery({
    queryKey: ['batch', 'evidence', batchId],
    queryFn: () => farmerApi.evidence(batchId),
    enabled: Boolean(batchId),
    retry: false,
  });

  const historyEvents = historyQuery.data?.history ?? [];
  const labHistoryEvent = historyEvents.find(
    (evt) => evt.event_type === 'LAB_TEST',
  );
  const labTestId =
    labHistoryEvent?.test_id || labHistoryEvent?.event_id || '';

  const labTestQuery = useQuery({
    queryKey: ['batch', 'lab-test', labTestId],
    queryFn: () => labApi.test(labTestId),
    enabled: Boolean(labTestId),
    retry: false,
  });

  const refetchAll = () => {
    void historyQuery.refetch();
    if (mode === 'farmer') void farmerBatchQuery.refetch();
    void evidenceQuery.refetch();
    if (labTestId) void labTestQuery.refetch();
  };

  useFocusRefetch(refetchAll, Boolean(batchId));

  const isLoading =
    historyQuery.isLoading ||
    historyQuery.isFetching ||
    (mode === 'farmer' &&
      (farmerBatchQuery.isLoading || farmerBatchQuery.isFetching));
  const batch = farmerBatchQuery.data ?? historyQuery.data?.batch;
  const primaryError =
    mode === 'farmer' ? farmerBatchQuery.error : historyQuery.error;

  if (isLoading) {
    return (
      <ScreenLayout header={<DetailHeader title="Batch Details" />}>
        <BatchDetailSkeleton />
      </ScreenLayout>
    );
  }

  if (primaryError || !batch) {
    return (
      <ScreenLayout header={<DetailHeader title="Batch Details" />}>
        <EmptyState
          action={
            <Button
              onPress={() => (primaryError ? refetchAll() : router.back())}
              variant="secondary">
              {primaryError ? 'Refresh' : 'Go back'}
            </Button>
          }
          badge="No data found"
          message="No harvest batch matches this identifier or you no longer have access to it."
          title="Batch not found"
          variant="notFound"
        />
      </ScreenLayout>
    );
  }

  const ownerRole = batch.current_owner_role;
  const isFarmerOwner =
    mode === 'farmer' &&
    user?.role === 'FARMER' &&
    (ownerRole
      ? ownerRole === 'FARMER'
      : !['WITH_COLLECTOR', 'WITH_FACTORY', 'IN_MANUFACTURING', 'MANUFACTURED'].includes(
          batch.status,
        ));
  const isCollectorOwner =
    user?.role === 'COLLECTOR' &&
    (ownerRole
      ? ownerRole === 'COLLECTOR'
      : ['WITH_COLLECTOR', 'APPROVED', 'REJECTED'].includes(batch.status));

  const canEditBatch = isFarmerOwner && batch.status === 'REGISTERED';
  const canEditEvidence =
    isFarmerOwner && ['REGISTERED', 'COLLECTED'].includes(batch.status);
  const canRequestLabTest =
    (isFarmerOwner &&
      !['UNDER_TESTING', 'IN_MANUFACTURING', 'MANUFACTURED'].includes(
        batch.status,
      )) ||
    (isCollectorOwner &&
      ['WITH_COLLECTOR', 'APPROVED', 'REJECTED'].includes(batch.status));
  const canInitiateTransfer =
    (isFarmerOwner &&
      !['IN_MANUFACTURING', 'MANUFACTURED'].includes(batch.status)) ||
    (isCollectorOwner &&
      ['WITH_COLLECTOR', 'APPROVED', 'REJECTED'].includes(batch.status));

  const isLabApproved =
    batch.status === 'APPROVED' ||
    labTestQuery.data?.status === 'APPROVED' ||
    labHistoryEvent?.status === 'APPROVED';

  const uploadPhotoEvidence = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      notify('Media library permission is required.', 'error');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (res.canceled || !res.assets[0]) return;
    setUploadingEvidence(true);
    try {
      const asset = res.assets[0];
      await farmerApi.uploadEvidence(
        batch.batch_id,
        imageAssetToUpload(asset),
        'PHOTO',
        asset.fileName || `photo-${Date.now()}.jpg`,
      );
      await evidenceQuery.refetch();
      notify('Field photo uploaded.');
    } catch (error) {
      notify(getApiErrorMessage(error), 'error');
    } finally {
      setUploadingEvidence(false);
    }
  };

  const uploadDocumentEvidence = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: [
        'application/pdf',
        'image/*',
        'video/*',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'text/plain',
        'text/csv',
      ],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets[0]) return;
    setUploadingEvidence(true);
    try {
      const asset = res.assets[0];
      const kind = asset.mimeType?.startsWith('image/') ? 'PHOTO' : 'DOCUMENT';
      await farmerApi.uploadEvidence(
        batch.batch_id,
        documentAssetToUpload(asset),
        kind,
        asset.name,
      );
      await evidenceQuery.refetch();
      notify('Field document uploaded.');
    } catch (error) {
      notify(getApiErrorMessage(error), 'error');
    } finally {
      setUploadingEvidence(false);
    }
  };

  const certificateTarget = (testId: string, explicitUrl?: string | null) => ({
    key: `cert-${testId}`,
    urlOrPath:
      explicitUrl?.trim() ||
      `/api/private/lab-tests/${encodeURIComponent(testId)}/certificate/`,
    filename: `lab-certificate-${testId}.pdf`,
    mimeType: 'application/pdf',
  });

  const origin =
    [batch.village, batch.district, batch.state].filter(Boolean).join(', ') ||
    '—';
  const labTest = labTestQuery.data;

  return (
    <>
      <ScreenLayout
        footer={
          canRequestLabTest || canInitiateTransfer ? (
            <View style={styles.footerActions}>
              {canRequestLabTest ? (
                <Button
                  iconLeft={<Beaker color={Palette.ink} size={15} />}
                  onPress={() => setActionMode('lab')}
                  style={styles.footerBtn}
                  variant="secondary">
                  Request lab test
                </Button>
              ) : null}
              {canInitiateTransfer ? (
                <Button
                  iconLeft={<Truck color={Palette.white} size={15} />}
                  onPress={() => setActionMode('transfer')}
                  style={styles.footerBtn}>
                  {isCollectorOwner ? 'Transfer to factory' : 'Transfer batch'}
                </Button>
              ) : null}
            </View>
          ) : undefined
        }
        header={
          <DetailHeader
            rightAction={
              canEditBatch ? (
                <Pressable
                  accessibilityLabel="Edit batch"
                  onPress={() => setEditingBatch(true)}
                  style={styles.editIconBtn}>
                  <Edit3 color={Palette.forest} size={17} />
                </Pressable>
              ) : undefined
            }
            status={batch.status}
            subtitle={batch.batch_id}
            title={batch.herb_name}
          />
        }
        onRefresh={refetchAll}
        refreshing={
          historyQuery.isRefetching ||
          farmerBatchQuery.isRefetching ||
          evidenceQuery.isRefetching
        }>
        <PageHeader
          description={`${batch.botanical_name} · ${batch.batch_id}`}
          eyebrow="Batch traceability"
          title={batch.herb_name}
        />

        <Card subtitle="Harvest & origin summary" title="Batch details">
          <KeyValueRow label="Batch ID" value={batch.batch_id} />
          <KeyValueRow label="Source type" value={formatStatusLabel(batch.source_type)} />
          <KeyValueRow label="Plant part" value={batch.plant_part || '—'} />
          <KeyValueRow label="Cultivar" value={batch.cultivar || '—'} />
          <KeyValueRow label="Quality grade" value={batch.quality_grade || '—'} />
          <KeyValueRow
            label="Quantity available"
            value={`${formatQuantity(batch.available_quantity)} ${batch.unit}`}
          />
          <KeyValueRow
            label="Harvest date"
            value={formatDate(batch.collection_date)}
          />
          <KeyValueRow label="Origin" value={origin} />
          <KeyValueRow
            isLast
            label="GACP attested"
            value={batch.gacp_attested ? 'Yes' : 'No'}
          />
        </Card>

        {labHistoryEvent || labTest ? (
          <Card
            actions={
              labTest?.status || labHistoryEvent?.status ? (
                <StatusBadge
                  value={labTest?.status ?? labHistoryEvent?.status}
                />
              ) : undefined
            }
            subtitle={
              labTest?.laboratory_name ??
              labHistoryEvent?.lab_name ??
              labHistoryEvent?.laboratory ??
              'Laboratory quality summary'
            }
            title="Laboratory test results">
            {labTestQuery.isLoading || labTestQuery.isFetching ? (
              <InlineCardSkeleton rows={4} />
            ) : labTest ? (
              <View style={styles.labStack}>
                <KeyValueRow label="Test type" value={labTest.test_type} />
                <KeyValueRow
                  label="Test date"
                  value={formatDate(labTest.test_date)}
                />
                {labTest.result_summary ? (
                  <KeyValueRow
                    label="Summary"
                    value={labTest.result_summary}
                  />
                ) : null}
                {labTest.test_result ? (
                  <KeyValueRow
                    isLast={labTest.measurements.length === 0}
                    label="Observations"
                    value={labTest.test_result}
                  />
                ) : null}

                {labTest.measurements.length > 0 ? (
                  <View style={styles.measurementList}>
                    <Text style={styles.subHeading}>Lab test parameters</Text>
                    {labTest.measurements.map((m, idx) => (
                      <View
                        key={m.measurement_id ?? `${m.analyte}-${idx}`}
                        style={styles.measurementRow}>
                        <View style={styles.measurementCopy}>
                          <Text style={styles.measurementAnalyte}>
                            {m.analyte}
                          </Text>
                          <Text style={styles.measurementMeta}>
                            {m.method || 'Standard method'} · {m.result_value}{' '}
                            {m.unit}
                            {m.threshold ? ` (Limit: ${m.threshold})` : ''}
                          </Text>
                        </View>
                        <StatusBadge value={m.verdict} />
                      </View>
                    ))}
                  </View>
                ) : null}

                {labTest.certificate_available ? (
                  <FileActionPair
                    downloadLabel="Download"
                    downloading={isDownloading(`cert-${labTest.test_id}`)}
                    onDownload={() =>
                      void downloadFile(
                        certificateTarget(
                          labTest.test_id,
                          labTest.certificate_url,
                        ),
                      )
                    }
                    onView={() =>
                      void viewFile(
                        certificateTarget(
                          labTest.test_id,
                          labTest.certificate_url,
                        ),
                      )
                    }
                    viewLabel="View"
                    viewing={isViewing(`cert-${labTest.test_id}`)}
                  />
                ) : null}
              </View>
            ) : (
              <View style={styles.labStack}>
                <KeyValueRow
                  label="Status"
                  value={formatStatusLabel(labHistoryEvent?.status)}
                />
                <KeyValueRow
                  label="Laboratory"
                  value={
                    labHistoryEvent?.lab_name ||
                    labHistoryEvent?.laboratory ||
                    'Assigned laboratory'
                  }
                />
                <KeyValueRow
                  isLast
                  label="Recorded"
                  value={
                    labHistoryEvent?.occurred_at
                      ? formatDate(labHistoryEvent.occurred_at.slice(0, 10))
                      : '—'
                  }
                />
                {labTestId ? (
                  <FileActionPair
                    downloadLabel="Download"
                    downloading={isDownloading(`cert-${labTestId}`)}
                    onDownload={() =>
                      void downloadFile(certificateTarget(labTestId))
                    }
                    onView={() => void viewFile(certificateTarget(labTestId))}
                    viewLabel="View"
                    viewing={isViewing(`cert-${labTestId}`)}
                  />
                ) : null}
              </View>
            )}
          </Card>
        ) : null}

        {!evidenceQuery.error ? (
          <Card
            actions={
              canEditEvidence ? (
                <View style={styles.evidenceActions}>
                  <Button
                    iconLeft={<UploadCloud color={Palette.ink} size={14} />}
                    loading={uploadingEvidence}
                    onPress={() => void uploadPhotoEvidence()}
                    style={styles.smallBtn}
                    variant="secondary">
                    Photo
                  </Button>
                  <Button
                    iconLeft={<FileText color={Palette.ink} size={14} />}
                    loading={uploadingEvidence}
                    onPress={() => void uploadDocumentEvidence()}
                    style={styles.smallBtn}
                    variant="secondary">
                    Doc
                  </Button>
                </View>
              ) : undefined
            }
            subtitle="Photos and documents attached to this batch"
            title="Field evidence">
            {evidenceQuery.isLoading || evidenceQuery.isFetching ? (
              <InlineEvidenceSkeleton />
            ) : (evidenceQuery.data?.length ?? 0) === 0 ? (
              <EmptyState
                badge="No evidence"
                compact
                message="Evidence will appear here once uploaded."
                title="No field evidence"
                variant="evidence"
              />
            ) : (
              <View style={styles.evidenceList}>
                {evidenceQuery.data?.map((evidence) => {
                  const key = `ev-${evidence.evidence_id}`;
                  const target = {
                    key,
                    urlOrPath: evidence.file,
                    filename: evidence.label || undefined,
                    mimeType:
                      evidence.kind === 'PHOTO' ? 'image/jpeg' : undefined,
                  };
                  return (
                    <FileAttachmentRow
                      downloading={isDownloading(key)}
                      filename={evidence.label || undefined}
                      key={evidence.evidence_id}
                      kind={evidence.kind}
                      mimeType={
                        evidence.kind === 'PHOTO' ? 'image/jpeg' : undefined
                      }
                      onDownload={() => void downloadFile(target)}
                      onView={() => void viewFile(target)}
                      subtitle={`Uploaded ${formatDate(evidence.created_at.slice(0, 10))}`}
                      title={evidence.label || evidence.kind}
                      viewing={isViewing(key)}
                    />
                  );
                })}
              </View>
            )}
          </Card>
        ) : null}

        <Card
          subtitle="Tap any stage to inspect custody handovers, laboratory assays, and manufacturing metadata"
          title="Traceability graph">
          {historyEvents.length > 0 ? (
            <TraceabilityGraph events={historyEvents} />
          ) : (
            <EmptyState
              badge="No history"
              compact
              message="No workflow events are currently recorded."
              title="History not available"
              variant="history"
            />
          )}
        </Card>
      </ScreenLayout>

      {actionMode ? (
        <BatchActionModal
          actorRole={isCollectorOwner ? 'COLLECTOR' : 'FARMER'}
          batch={batch}
          isLabApproved={isLabApproved}
          mode={actionMode}
          onClose={() => setActionMode(null)}
        />
      ) : null}

      {editingBatch ? (
        <EditBatchModal
          batch={batch}
          onClose={() => setEditingBatch(false)}
          onSaved={() => {
            setEditingBatch(false);
            refetchAll();
          }}
        />
      ) : null}

      {previewModal}
    </>
  );
}

function EditBatchModal({
  batch,
  onClose,
  onSaved,
}: {
  batch: HerbBatch;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState('');

  const form = useForm<EditBatchValues>({
    resolver: zodResolver(editBatchSchema),
    defaultValues: {
      herb_name: batch.herb_name,
      botanical_name: batch.botanical_name,
      plant_part: batch.plant_part,
      cultivar: batch.cultivar,
      quality_grade: batch.quality_grade,
      quantity: batch.quantity,
      unit: batch.unit,
      source_type: batch.source_type,
      collection_date: batch.collection_date,
      collection_time: batch.collection_time,
      collection_address: batch.collection_address,
      village: batch.village,
      district: batch.district,
      state: batch.state,
      packaging_details: batch.packaging_details,
      description: batch.description,
      drying_notes: batch.drying_notes,
      gacp_attested: batch.gacp_attested,
      remarks: batch.remarks,
    },
  });

  const mutation = useMutation({
    mutationFn: (values: EditBatchValues) =>
      farmerApi.updateBatch(batch.batch_id, values as Partial<BatchInput>),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['farmer'] });
      await queryClient.invalidateQueries({ queryKey: ['batch'] });
      notify('Batch details updated.');
      onSaved();
    },
    onError: (error) => setErrorMsg(getApiErrorMessage(error)),
  });

  return (
    <Modal
      animationType="slide"
      navigationBarTranslucent
      onRequestClose={onClose}
      presentationStyle="pageSheet"
      statusBarTranslucent
      visible>
      <ModalSafeView backgroundColor={Palette.paper}>
        <View style={styles.modalHeader}>
          <View style={styles.modalTitleWrap}>
            <Text style={styles.modalTitle}>Edit batch</Text>
            <Text style={styles.modalSub}>{batch.batch_id}</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <X color={Palette.ink} size={20} />
          </Pressable>
        </View>

        <AppKeyboardAwareScrollView
          bottomOffset={24}
          contentContainerStyle={styles.modalBody}
          style={styles.modalRoot}>
          {errorMsg ? <ErrorState message={errorMsg} /> : null}

          <Controller
            control={form.control}
            name="herb_name"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                error={form.formState.errors.herb_name?.message}
                label="Herb name"
                onBlur={onBlur}
                onChangeText={onChange}
                required
                value={value}
              />
            )}
          />
          <Controller
            control={form.control}
            name="botanical_name"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                error={form.formState.errors.botanical_name?.message}
                label="Botanical name"
                onBlur={onBlur}
                onChangeText={onChange}
                required
                value={value}
              />
            )}
          />
          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <Controller
                control={form.control}
                name="quantity"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormField
                    error={form.formState.errors.quantity?.message}
                    keyboardType="decimal-pad"
                    label="Quantity"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    required
                    value={value}
                  />
                )}
              />
            </View>
            <View style={styles.halfField}>
              <Controller
                control={form.control}
                name="unit"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormField
                    error={form.formState.errors.unit?.message}
                    label="Unit"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    required
                    value={value}
                  />
                )}
              />
            </View>
          </View>
          <Controller
            control={form.control}
            name="source_type"
            render={({ field: { onChange, value } }) => (
              <SelectField
                label="Source type"
                onSelect={(val) =>
                  onChange(val as 'CULTIVATED' | 'WILD_COLLECTED')
                }
                options={[
                  { label: 'Cultivated', value: 'CULTIVATED' },
                  { label: 'Wild Collected', value: 'WILD_COLLECTED' },
                ]}
                required
                value={value}
              />
            )}
          />
          <Controller
            control={form.control}
            name="plant_part"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                label="Plant part"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
            )}
          />
          <Controller
            control={form.control}
            name="quality_grade"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                label="Quality grade"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
            )}
          />
          <Controller
            control={form.control}
            name="collection_address"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                error={form.formState.errors.collection_address?.message}
                label="Origin address"
                onBlur={onBlur}
                onChangeText={onChange}
                required
                value={value}
              />
            )}
          />
          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <Controller
                control={form.control}
                name="village"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormField
                    error={form.formState.errors.village?.message}
                    label="Village"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    required
                    value={value}
                  />
                )}
              />
            </View>
            <View style={styles.halfField}>
              <Controller
                control={form.control}
                name="district"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormField
                    error={form.formState.errors.district?.message}
                    label="District"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    required
                    value={value}
                  />
                )}
              />
            </View>
          </View>
          <Controller
            control={form.control}
            name="state"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                error={form.formState.errors.state?.message}
                label="State"
                onBlur={onBlur}
                onChangeText={onChange}
                required
                value={value}
              />
            )}
          />
          <Controller
            control={form.control}
            name="drying_notes"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                label="Drying notes"
                multiline
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
            )}
          />
          <Controller
            control={form.control}
            name="gacp_attested"
            render={({ field: { onChange, value } }) => (
              <SwitchField
                label="GACP practices attested"
                onValueChange={onChange}
                value={value}
              />
            )}
          />
          <Controller
            control={form.control}
            name="remarks"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                label="Remarks"
                multiline
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
            )}
          />
        </AppKeyboardAwareScrollView>

        <View style={styles.modalFooter}>
          <Button
            onPress={onClose}
            style={styles.modalCancel}
            variant="secondary">
            Cancel
          </Button>
          <Button
            iconLeft={<Save color={Palette.white} size={15} />}
            loading={mutation.isPending}
            onPress={() =>
              void form.handleSubmit((vals) => mutation.mutate(vals))()
            }
            style={styles.modalSubmit}>
            {mutation.isPending ? 'Saving…' : 'Save changes'}
          </Button>
        </View>
      </ModalSafeView>
    </Modal>
  );
}

function BatchActionModal({
  actorRole,
  batch,
  isLabApproved,
  mode,
  onClose,
}: {
  actorRole: 'FARMER' | 'COLLECTOR';
  batch: HerbBatch;
  isLabApproved: boolean;
  mode: 'lab' | 'transfer';
  onClose: () => void;
}) {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [transferTargetRole, setTransferTargetRole] = useState<
    'COLLECTOR' | 'FACTORY'
  >(actorRole === 'COLLECTOR' ? 'FACTORY' : 'COLLECTOR');
  const [selectedParticipant, setSelectedParticipant] = useState('');
  const [testType, setTestType] = useState('');
  const [location, setLocation] = useState('');
  const [remarks, setRemarks] = useState('');
  const [message, setMessage] = useState('');
  const [working, setWorking] = useState(false);

  const effectiveTargetRole: 'LAB' | 'COLLECTOR' | 'FACTORY' =
    mode === 'lab'
      ? 'LAB'
      : actorRole === 'COLLECTOR'
        ? 'FACTORY'
        : transferTargetRole;

  useEffect(() => {
    if (mode !== 'transfer') return;
    let active = true;
    void (async () => {
      const resolved = await getGrantedDeviceLocation();
      if (!active || !resolved) return;
      setLocation((curr) => (curr.trim() ? curr : resolved.address));
    })();
    return () => {
      active = false;
    };
  }, [mode]);

  const participantsQuery = useQuery({
    queryKey: ['participants', effectiveTargetRole],
    queryFn: () => participantsApi.list(effectiveTargetRole),
  });

  const roleName =
    effectiveTargetRole === 'LAB'
      ? 'Laboratory'
      : effectiveTargetRole === 'FACTORY'
        ? 'Factory'
        : 'Collector';
  const participantOptions = (participantsQuery.data?.results ?? []).map(
    (p) => ({
      label: p.profile_name,
      subtitle: p.profile_registration_number
        ? `Reg: ${p.profile_registration_number}`
        : p.name,
      value: effectiveTargetRole === 'LAB' ? p.profile_id : String(p.id),
    }),
  );

  const submit = async () => {
    setWorking(true);
    setMessage('');
    try {
      if (!selectedParticipant) {
        throw new Error(`Select an approved ${roleName.toLowerCase()}.`);
      }
      if (mode === 'lab') {
        if (!testType.trim()) {
          throw new Error('Enter the requested test type.');
        }
        await labApi.submitBatch({
          batch_id: batch.batch_id,
          laboratory_id: selectedParticipant,
          test_type: testType.trim(),
          test_date: new Date().toISOString().slice(0, 10),
          test_parameters: {},
        });
        notify('Laboratory test request submitted.');
      } else {
        if (
          actorRole === 'FARMER' &&
          effectiveTargetRole === 'FACTORY' &&
          !isLabApproved
        ) {
          throw new Error(
            'Only lab-approved batches can be transferred directly from a Farmer to a Factory.',
          );
        }
        if (!location.trim()) {
          throw new Error('Enter the transfer location.');
        }
        await collectorApi.initiate({
          batch_id: batch.batch_id,
          to_party: Number(selectedParticipant),
          quantity: batch.available_quantity,
          transfer_location: location.trim(),
          remarks,
        });
        notify(
          'Transfer request created. Custody updates once the recipient accepts.',
        );
      }
      await queryClient.invalidateQueries({ queryKey: ['farmer'] });
      await queryClient.invalidateQueries({ queryKey: ['collector'] });
      await queryClient.invalidateQueries({ queryKey: ['batch'] });
      onClose();
    } catch (error) {
      setMessage(getApiErrorMessage(error));
    } finally {
      setWorking(false);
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
        <View style={styles.modalHeader}>
          <View style={styles.modalTitleWrap}>
            <Text style={styles.modalTitle}>
              {mode === 'lab'
                ? 'Submit for laboratory testing'
                : `Transfer batch to ${roleName}`}
            </Text>
            <Text style={styles.modalSub}>{batch.batch_id}</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <X color={Palette.ink} size={20} />
          </Pressable>
        </View>

        <AppKeyboardAwareScrollView
          bottomOffset={24}
          contentContainerStyle={styles.modalBody}
          style={styles.modalRoot}>
          {mode === 'transfer' && actorRole === 'FARMER' ? (
            <View style={styles.targetSection}>
              <SelectField
                label="Recipient type"
                onSelect={(nextRole) => {
                  const chosen =
                    nextRole === 'FACTORY' ? 'FACTORY' : 'COLLECTOR';
                  setTransferTargetRole(chosen);
                  setSelectedParticipant('');
                  setMessage('');
                }}
                options={[
                  {
                    label: 'Collector',
                    subtitle: 'Standard handover (any batch status)',
                    value: 'COLLECTOR',
                  },
                  {
                    label: 'Factory (Direct)',
                    subtitle: isLabApproved
                      ? 'Eligible: batch has approved lab clearance'
                      : 'Requires lab approval before direct handover',
                    value: 'FACTORY',
                  },
                ]}
                searchable={false}
                value={transferTargetRole}
              />
              {transferTargetRole === 'FACTORY' && !isLabApproved ? (
                <InlineNotice>
                  Direct Farmer to Factory transfers require an approved lab
                  test. Select a Collector instead or complete lab testing first.
                </InlineNotice>
              ) : null}
            </View>
          ) : null}

          {participantsQuery.isLoading || participantsQuery.isFetching ? (
            <SkeletonFormFields fields={3} hasSubmitButton />
          ) : participantsQuery.error || participantOptions.length === 0 ? (
            <EmptyState
              action={
                <Button
                  onPress={() => void participantsQuery.refetch()}
                  variant="secondary">
                  Refresh
                </Button>
              }
              badge="No data found"
              compact
              message={`No verified ${roleName.toLowerCase()} accounts are available yet.`}
              title={`No verified ${roleName.toLowerCase()}s`}
              variant="notFound"
            />
          ) : (
            <View style={styles.formStack}>
              <SelectField
                hint={
                  participantOptions.length === 0
                    ? `No verified ${roleName.toLowerCase()}s are available yet.`
                    : undefined
                }
                label={`Verified ${roleName}`}
                onSelect={setSelectedParticipant}
                options={participantOptions}
                placeholder={`Choose ${roleName.toLowerCase()}`}
                required
                value={selectedParticipant}
              />

              {mode === 'lab' ? (
                <FormField
                  label="Test type"
                  onChangeText={setTestType}
                  placeholder="Purity and safety screening"
                  required
                  value={testType}
                />
              ) : (
                <>
                  <InlineNotice>
                    Full batch transfer: {formatQuantity(batch.available_quantity)}{' '}
                    {batch.unit}
                  </InlineNotice>
                  <FormField
                    label="Transfer location"
                    onChangeText={setLocation}
                    placeholder="Collection hub or village"
                    required
                    value={location}
                  />
                  <FormField
                    label="Dispatch notes"
                    multiline
                    onChangeText={setRemarks}
                    value={remarks}
                  />
                </>
              )}

              {message ? <ErrorState message={message} /> : null}
            </View>
          )}
        </AppKeyboardAwareScrollView>

        <View style={styles.modalFooter}>
          <Button
            onPress={onClose}
            style={styles.modalCancel}
            variant="secondary">
            Cancel
          </Button>
          <Button
            disabled={
              participantOptions.length === 0 ||
              (mode === 'transfer' &&
                actorRole === 'FARMER' &&
                effectiveTargetRole === 'FACTORY' &&
                !isLabApproved)
            }
            iconRight={<ArrowRight color={Palette.white} size={15} />}
            loading={working}
            onPress={() => void submit()}
            style={styles.modalSubmit}>
            {working
              ? 'Submitting…'
              : mode === 'lab'
                ? 'Submit request'
                : 'Initiate transfer'}
          </Button>
        </View>
      </ModalSafeView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  editIconBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerActions: {
    flexDirection: 'row',
    gap: 10,
  },
  footerBtn: {
    flex: 1,
    minWidth: 0,
  },
  labStack: {
    gap: 12,
  },
  subHeading: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '700',
  },
  measurementList: {
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Palette.borderLight,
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
  measurementMeta: {
    color: Palette.muted,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  evidenceActions: {
    flexDirection: 'row',
    gap: 6,
  },
  smallBtn: {
    minHeight: 36,
    paddingHorizontal: 10,
  },
  evidenceList: {
    gap: 8,
  },
  evidenceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderLight,
  },
  evidenceLeft: {
    flex: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  evidenceLabel: {
    flex: 1,
    minWidth: 0,
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  evidenceRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  evidenceDate: {
    color: Palette.muted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  timeline: {
    gap: 0,
  },
  timelineItem: {
    flexDirection: 'row',
    gap: 12,
  },
  timelineTrack: {
    alignItems: 'center',
    width: 24,
  },
  timelineDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Palette.sageBorder,
    backgroundColor: Palette.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineLine: {
    width: 1,
    flex: 1,
    backgroundColor: '#DCE7DF',
    marginVertical: 2,
  },
  timelineCopy: {
    flex: 1,
    paddingBottom: 18,
    gap: 3,
  },
  timelineTitle: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  timelineMeta: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  timelineDate: {
    color: Palette.mutedLight,
    fontSize: 11,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: Palette.paper,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  modalTitleWrap: {
    flex: 1,
    gap: 2,
  },
  modalTitle: {
    color: Palette.forest,
    fontSize: 17,
    fontWeight: '700',
  },
  modalSub: {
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
  modalBody: {
    padding: 16,
    gap: 16,
  },
  formStack: {
    gap: 16,
  },
  targetSection: {
    marginBottom: 14,
    gap: 10,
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
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: Palette.paper,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  modalCancel: {
    flex: 0.4,
    minWidth: 0,
  },
  modalSubmit: {
    flex: 0.6,
    minWidth: 0,
  },
});
