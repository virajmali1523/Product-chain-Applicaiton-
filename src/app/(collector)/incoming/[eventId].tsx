import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, ExternalLink, X } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { collectorApi, getApiErrorMessage } from '@/api';
import { DetailHeader } from '@/components/DetailHeader';
import { useToast } from '@/components/ToastProvider';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  KeyValueRow,
  PageHeader,
  ScreenLayout,
  TransferDetailSkeleton,
} from '@/components/ui';
import { formatStatusLabel } from '@/constants/status';
import { Palette } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';
import { formatDate, formatQuantity } from '@/utils/format';

export default function CollectorIncomingDetailScreen() {
  const { eventId = '' } = useLocalSearchParams<{ eventId?: string }>();
  const decodedId = decodeURIComponent(eventId);
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [remarks, setRemarks] = useState('');
  const [message, setMessage] = useState('');
  const [confirmReject, setConfirmReject] = useState(false);

  const pending = useQuery({
    queryKey: ['collector', 'incoming'],
    queryFn: () => collectorApi.pendingTransfers(),
  });

  useFocusRefetch(() => {
    void pending.refetch();
  });

  const event = pending.data?.results.find(
    (item) => item.event_id === decodedId,
  );

  const action = useMutation({
    mutationFn: async (accepted: boolean) => {
      if (accepted) return collectorApi.accept(decodedId, remarks);
      if (!remarks.trim()) {
        throw new Error('Enter rejection remarks before rejecting this transfer.');
      }
      return collectorApi.reject(decodedId, remarks.trim());
    },
    onSuccess: async (_result, accepted) => {
      await queryClient.invalidateQueries({ queryKey: ['collector'] });
      notify(
        accepted
          ? 'Transfer accepted and custody updated.'
          : 'Transfer request rejected.',
      );
      router.replace('/(collector)/(tabs)/incoming');
    },
    onError: (error) => setMessage(getApiErrorMessage(error)),
  });

  return (
    <>
      <ScreenLayout
        footer={
          event ? (
            <View style={styles.decisionRow}>
              <Button
                disabled={action.isPending}
                iconLeft={<X color={Palette.red} size={15} />}
                onPress={() => {
                  if (!remarks.trim()) {
                    setMessage(
                      'Please enter rejection remarks before rejecting this transfer.',
                    );
                    return;
                  }
                  setMessage('');
                  setConfirmReject(true);
                }}
                style={styles.rejectBtn}
                variant="danger">
                Reject
              </Button>
              <Button
                iconLeft={<Check color={Palette.white} size={15} />}
                loading={action.isPending}
                onPress={() => action.mutate(true)}
                style={styles.acceptBtn}>
                {action.isPending ? 'Saving…' : 'Accept transfer'}
              </Button>
            </View>
          ) : undefined
        }
        header={
          <DetailHeader
            status={event?.status}
            subtitle={event?.batch_identifier}
            title={event?.herb_name ?? 'Transfer Request'}
          />
        }
        onRefresh={() => void pending.refetch()}
        refreshing={pending.isRefetching}>
        {pending.isLoading || pending.isFetching ? (
          <TransferDetailSkeleton />
        ) : pending.error || !event ? (
          <>
            <PageHeader eyebrow="Custody request" title="Transfer not found" />
            <EmptyState
              action={
                <Button
                  onPress={() =>
                    pending.error ? void pending.refetch() : router.back()
                  }
                  variant="secondary">
                  {pending.error ? 'Refresh' : 'Go back'}
                </Button>
              }
              badge="No data found"
              message="It may have already been accepted, rejected, or removed from your pending list."
              title="This request is no longer pending"
              variant="notFound"
            />
          </>
        ) : (
          <>
            <PageHeader
              description={`${event.batch_identifier} · ${formatQuantity(event.quantity)} ${event.unit}`}
              eyebrow="Incoming transfer details"
              title={event.herb_name}
            />

            <Card
              actions={
                <Button
                  iconRight={<ExternalLink color={Palette.ink} size={14} />}
                  onPress={() =>
                    router.push({
                      pathname: '/batch/[batchId]',
                      params: { batchId: event.batch_identifier },
                    })
                  }
                  style={styles.inspectBtn}
                  variant="secondary">
                  Inspect batch
                </Button>
              }
              subtitle="Review transfer details before taking action"
              title="Batch and sender">
              <KeyValueRow label="Sender" value={event.from_party_name} />
              <KeyValueRow
                label="Batch identifier"
                value={event.batch_identifier}
              />
              <KeyValueRow
                label="Botanical name"
                value={event.botanical_name}
              />
              <KeyValueRow
                label="Quantity"
                value={`${formatQuantity(event.quantity)} ${event.unit}`}
              />
              <KeyValueRow
                label="Transfer location"
                value={event.transfer_location}
              />
              <KeyValueRow
                label="Transfer date"
                value={formatDate(event.transfer_date)}
              />
              <KeyValueRow
                label="Status"
                value={formatStatusLabel(event.status)}
              />
              <KeyValueRow
                isLast
                label="Transfer notes"
                value={event.remarks || 'No notes provided'}
              />
            </Card>

            <Card
              subtitle="Review remarks are required when rejecting a transfer and are saved in the custody log."
              title="Review notes">
              <View style={styles.reviewStack}>
                <FormField
                  label="Review notes / rejection reason"
                  multiline
                  onChangeText={setRemarks}
                  placeholder="Enter remarks (required when rejecting)…"
                  value={remarks}
                />
                {message ? <ErrorState message={message} /> : null}
              </View>
            </Card>
          </>
        )}
      </ScreenLayout>

      <ConfirmDialog
        cancelLabel="Keep pending"
        confirmLabel="Reject transfer"
        loading={action.isPending}
        message="Are you sure you want to reject this incoming custody transfer? The sender will be notified."
        onCancel={() => setConfirmReject(false)}
        onConfirm={() => {
          setConfirmReject(false);
          action.mutate(false);
        }}
        title="Reject incoming transfer?"
        tone="danger"
        visible={confirmReject}
      />
    </>
  );
}

const styles = StyleSheet.create({
  inspectBtn: {
    minHeight: 36,
    paddingHorizontal: 10,
  },
  reviewStack: {
    gap: 12,
  },
  decisionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  rejectBtn: {
    flex: 0.42,
    minWidth: 0,
  },
  acceptBtn: {
    flex: 0.58,
    minWidth: 0,
  },
});
