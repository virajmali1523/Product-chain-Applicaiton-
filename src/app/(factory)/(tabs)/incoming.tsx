import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { factoryApi, getApiErrorMessage } from '@/api';
import type { TransferEvent } from '@/api/types';
import { PortalHeader } from '@/components/PortalHeader';
import { useToast } from '@/components/ToastProvider';
import { TransferCard } from '@/components/TransferCard';
import {
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  ScreenLayout,
} from '@/components/ui';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';
import { formatQuantity } from '@/utils/format';

export default function FactoryIncomingScreen() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [confirmEvent, setConfirmEvent] = useState<TransferEvent | null>(null);

  const incoming = useQuery({
    queryKey: ['factory', 'incoming'],
    queryFn: factoryApi.pendingTransfers,
  });

  useFocusRefetch(() => {
    void incoming.refetch();
  });

  const mutation = useMutation({
    mutationFn: (eventId: string) => factoryApi.receiveTransfer(eventId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['factory'] });
      await queryClient.invalidateQueries({ queryKey: ['collector'] });
      notify('Batch received. Custody has been updated.');
    },
  });

  const events = incoming.data?.results ?? [];

  return (
    <>
      <ScreenLayout
        header={<PortalHeader portalTitle="Factory Portal" />}
        inTabs
        onRefresh={() => void incoming.refetch()}
        refreshing={incoming.isRefetching}>
        <PageHeader
          description="Tap any batch identifier to inspect provenance, then acknowledge receipt to update custody."
          eyebrow="Raw material intake"
          title="Incoming batches"
        />

        {mutation.error ? (
          <ErrorState message={getApiErrorMessage(mutation.error)} />
        ) : null}

        {incoming.isLoading || incoming.isFetching ? (
          <ListSkeleton variant="transfer" wrappedInCard />
        ) : incoming.error ? (
          <ErrorState
            message={getApiErrorMessage(incoming.error)}
            onRetry={() => void incoming.refetch()}
          />
        ) : (
          <Card
            subtitle={`${incoming.data?.count ?? 0} transfers`}
            title="Pending receiving queue">
            {events.length === 0 ? (
              <EmptyState
                message="A batch appears here after a Collector initiates a transfer to your account."
                title="No incoming batches"
              />
            ) : (
              <View style={styles.list}>
                {events.map((event) => (
                  <TransferCard
                    actionLabel="Receive batch"
                    actionLoading={
                      mutation.isPending &&
                      mutation.variables === event.event_id
                    }
                    event={event}
                    key={event.event_id}
                    onAction={() => setConfirmEvent(event)}
                    onPressBatch={() =>
                      router.push({
                        pathname: '/batch/[batchId]',
                        params: { batchId: event.batch_identifier },
                      })
                    }
                  />
                ))}
              </View>
            )}
          </Card>
        )}
      </ScreenLayout>

      <ConfirmDialog
        cancelLabel="Cancel"
        confirmLabel="Receive batch"
        loading={mutation.isPending}
        message={
          confirmEvent
            ? `Confirm receipt of ${confirmEvent.herb_name} (${formatQuantity(confirmEvent.quantity)} ${confirmEvent.unit}) from ${confirmEvent.from_party_name}? Custody will transfer to your Factory.`
            : ''
        }
        onCancel={() => setConfirmEvent(null)}
        onConfirm={() => {
          if (!confirmEvent) return;
          const id = confirmEvent.event_id;
          setConfirmEvent(null);
          mutation.mutate(id);
        }}
        title="Confirm batch receipt?"
        tone="primary"
        visible={confirmEvent !== null}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
  },
});
