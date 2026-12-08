import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, ChevronRight, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { factoryApi, getApiErrorMessage } from '@/api';
import { DetailHeader } from '@/components/DetailHeader';
import { useToast } from '@/components/ToastProvider';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  KeyValueRow,
  ManufacturingDetailSkeleton,
  PageHeader,
  ScreenLayout,
} from '@/components/ui';
import { formatStatusLabel } from '@/constants/status';
import { Palette, Radii } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';
import { formatDate, formatQuantity } from '@/utils/format';

export default function ManufacturingDetailScreen() {
  const { manufacturingId = '' } = useLocalSearchParams<{
    manufacturingId?: string;
  }>();
  const decodedId = decodeURIComponent(manufacturingId);
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [confirmCancel, setConfirmCancel] = useState(false);

  const recordsQuery = useQuery({
    queryKey: ['factory', 'manufacturing'],
    queryFn: () => factoryApi.manufacturingRecords(),
  });

  useFocusRefetch(() => {
    void recordsQuery.refetch();
  });

  const record = recordsQuery.data?.results.find(
    (item) => item.manufacturing_id === decodedId,
  );

  const lifecycle = useMutation({
    mutationFn: (complete: boolean) =>
      complete
        ? factoryApi.completeManufacturing(decodedId)
        : factoryApi.cancelManufacturing(decodedId),
    onSuccess: async (_res, complete) => {
      await queryClient.invalidateQueries({ queryKey: ['factory'] });
      notify(
        complete
          ? 'Manufacturing run completed and input stock consumed.'
          : 'Manufacturing draft cancelled.',
      );
      if (!complete) {
        router.back();
      }
    },
    onError: (error) => notify(getApiErrorMessage(error), 'error'),
  });

  const paramEntries = Object.entries(record?.process_parameters ?? {});

  return (
    <>
      <ScreenLayout
        footer={
          record?.status === 'PLANNED' ? (
            <View style={styles.footerRow}>
              <Button
                disabled={lifecycle.isPending}
                iconLeft={<X color={Palette.red} size={15} />}
                onPress={() => setConfirmCancel(true)}
                style={styles.cancelBtn}
                variant="danger">
                Cancel draft
              </Button>
              <Button
                iconLeft={<Check color={Palette.white} size={15} />}
                loading={lifecycle.isPending}
                onPress={() => lifecycle.mutate(true)}
                style={styles.completeBtn}>
                Complete run
              </Button>
            </View>
          ) : undefined
        }
        header={
          <DetailHeader
            status={record?.status}
            subtitle={record?.manufacturing_id ?? decodedId}
            title={record?.product_name ?? 'Manufacturing Run'}
          />
        }
        onRefresh={() => void recordsQuery.refetch()}
        refreshing={recordsQuery.isRefetching}>
        {recordsQuery.isLoading || recordsQuery.isFetching ? (
          <ManufacturingDetailSkeleton />
        ) : recordsQuery.error || !record ? (
          <EmptyState
            action={
              <Button
                onPress={() =>
                  recordsQuery.error
                    ? void recordsQuery.refetch()
                    : router.back()
                }
                variant="secondary">
                {recordsQuery.error ? 'Refresh' : 'Go back'}
              </Button>
            }
            badge="No data found"
            message="The requested manufacturing record could not be found."
            title="Run not found"
            variant="notFound"
          />
        ) : (
          <>
            <PageHeader
              description={`${record.manufacturing_id} · ${formatDate(record.process_date)}`}
              eyebrow="Production run"
              title={record.product_name}
            />

            <Card subtitle="Recorded manufacturing specifications" title="Run details">
              <KeyValueRow label="Run ID" value={record.manufacturing_id} />
              <KeyValueRow
                label="Status"
                value={formatStatusLabel(record.status)}
              />
              <KeyValueRow
                label="Process date"
                value={formatDate(record.process_date)}
              />
              <KeyValueRow
                label="Input quantity"
                value={`${formatQuantity(record.input_quantity)} ${record.unit}`}
              />
              <KeyValueRow
                label="Output quantity"
                value={`${formatQuantity(record.output_quantity)} ${record.unit}`}
              />
              <KeyValueRow
                label="Facility line"
                value={record.facility_line || '—'}
              />
              <KeyValueRow label="Shift" value={record.shift || '—'} />
              <KeyValueRow
                label="SOP reference"
                value={record.standard_operating_procedure || '—'}
              />
              <KeyValueRow
                label="Solvent / method"
                value={record.solvent_method || '—'}
              />
              <KeyValueRow
                label="Target yield ratio"
                value={record.target_yield_ratio || '—'}
              />
              <KeyValueRow
                label="Quality-control lead"
                value={record.quality_control_lead || '—'}
              />
              <KeyValueRow
                label="Description"
                value={record.process_description || '—'}
              />
              <KeyValueRow
                isLast
                label="Remarks"
                value={record.remarks || '—'}
              />
            </Card>

            <Card
              subtitle="Recorded operational measurements"
              title="Process parameters">
              {paramEntries.length === 0 ? (
                <EmptyState
                  badge="No parameters"
                  compact
                  message="No additional process parameters were recorded for this run."
                  title="No process parameters"
                  variant="manufacturing"
                />
              ) : (
                paramEntries.map(([key, value], idx) => (
                  <KeyValueRow
                    isLast={idx === paramEntries.length - 1}
                    key={key}
                    label={key}
                    value={String(value)}
                  />
                ))
              )}
            </Card>

            <Card
              subtitle="Tap any input batch to inspect provenance and lab results"
              title="Linked input batches">
              {record.input_batches.length === 0 ? (
                <EmptyState
                  badge="No data found"
                  compact
                  message="No input batches linked."
                  title="No inputs"
                  variant="batch"
                />
              ) : (
                <View style={styles.inputList}>
                  {record.input_batches.map((input) => (
                    <Pressable
                      key={input.batch_id}
                      onPress={() =>
                        router.push({
                          pathname: '/batch/[batchId]',
                          params: { batchId: input.batch_id },
                        })
                      }
                      style={({ pressed }) => [
                        styles.inputRow,
                        pressed && styles.pressed,
                      ]}>
                      <View style={styles.inputCopy}>
                        <Text style={styles.inputName}>{input.herb_name}</Text>
                        <Text style={styles.inputSub}>
                          {input.batch_id} · {input.botanical_name}
                        </Text>
                      </View>
                      <View style={styles.inputRight}>
                        <Text style={styles.inputQty}>
                          {formatQuantity(input.quantity_used)} {input.unit}
                        </Text>
                        <ChevronRight color={Palette.forest} size={16} />
                      </View>
                    </Pressable>
                  ))}
                </View>
              )}
            </Card>
          </>
        )}
      </ScreenLayout>

      <ConfirmDialog
        cancelLabel="Keep draft"
        confirmLabel="Cancel run"
        loading={lifecycle.isPending}
        message="Are you sure you want to cancel this draft manufacturing run? This action cannot be undone."
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          lifecycle.mutate(false);
        }}
        title="Cancel manufacturing draft?"
        tone="danger"
        visible={confirmCancel}
      />
    </>
  );
}

const styles = StyleSheet.create({
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 0.44,
    minWidth: 0,
  },
  completeBtn: {
    flex: 0.56,
    minWidth: 0,
  },
  inputList: {
    gap: 10,
  },
  inputRow: {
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
  inputCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  inputName: {
    color: Palette.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  inputSub: {
    color: Palette.muted,
    fontSize: 12,
  },
  inputRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  inputQty: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
