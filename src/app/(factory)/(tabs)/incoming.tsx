import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { factoryApi, getApiErrorMessage } from '@/api';
import type { TransferEvent } from '@/api/types';
import { SortBar, TRANSFER_SORTS } from '@/components/ListControls';
import { PortalHeader } from '@/components/PortalHeader';
import { SearchBar } from '@/components/SearchBar';
import { useToast } from '@/components/ToastProvider';
import { TransferCard } from '@/components/TransferCard';
import {
  Button,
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
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [ordering, setOrdering] = useState('-transfer_date');

  const incoming = useQuery({
    queryKey: ['factory', 'incoming', appliedSearch, ordering],
    queryFn: () =>
      factoryApi.pendingTransfers({
        search: appliedSearch || undefined,
        ordering,
      }),
  });

  useFocusRefetch(() => {
    void incoming.refetch();
  });

  const applySearch = () => setAppliedSearch(searchInput.trim());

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

        <SearchBar
          onChangeText={(text) => {
            setSearchInput(text);
            if (!text.trim() && appliedSearch) setAppliedSearch('');
          }}
          onSubmit={applySearch}
          placeholder="Search batch, herb, or sender…"
          value={searchInput}
        />

        <SortBar
          onChange={setOrdering}
          options={TRANSFER_SORTS}
          value={ordering}
        />

        {mutation.error ? (
          <ErrorState message={getApiErrorMessage(mutation.error)} />
        ) : null}

        {incoming.isLoading || incoming.isFetching ? (
          <ListSkeleton variant="transfer" wrappedInCard />
        ) : (
          <Card
            subtitle={`${incoming.data?.count ?? 0} transfers`}
            title="Pending receiving queue">
            {incoming.error || events.length === 0 ? (
              <EmptyState
                action={
                  appliedSearch ? (
                    <Button
                      onPress={() => {
                        setSearchInput('');
                        setAppliedSearch('');
                      }}
                      variant="secondary">
                      Clear search
                    </Button>
                  ) : (
                    <Button
                      onPress={() => void incoming.refetch()}
                      variant="secondary">
                      Refresh queue
                    </Button>
                  )
                }
                badge={appliedSearch || incoming.error ? 'No data found' : 'Queue clear'}
                message={
                  appliedSearch
                    ? `No incoming transfers matched "${appliedSearch}".`
                    : 'A batch appears here after a Collector or Farmer initiates a transfer to your account.'
                }
                title="No incoming batches"
                variant={appliedSearch ? 'search' : 'transfer'}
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
