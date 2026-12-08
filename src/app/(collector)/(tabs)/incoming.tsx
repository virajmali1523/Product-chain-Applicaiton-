import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { collectorApi } from '@/api';
import { SortBar, TRANSFER_SORTS } from '@/components/ListControls';
import { PortalHeader } from '@/components/PortalHeader';
import { SearchBar } from '@/components/SearchBar';
import { TransferCard } from '@/components/TransferCard';
import {
  Button,
  Card,
  EmptyState,
  ListSkeleton,
  PageHeader,
  ScreenLayout,
} from '@/components/ui';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';

export default function CollectorIncomingScreen() {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [ordering, setOrdering] = useState('-transfer_date');

  const query = useQuery({
    queryKey: ['collector', 'incoming', appliedSearch, ordering],
    queryFn: () =>
      collectorApi.pendingTransfers({
        search: appliedSearch || undefined,
        ordering,
      }),
  });

  useFocusRefetch(() => {
    void query.refetch();
  });

  const applySearch = () => setAppliedSearch(searchInput.trim());

  const events = query.data?.results ?? [];

  return (
    <ScreenLayout
      header={<PortalHeader portalTitle="Collector Portal" />}
      inTabs
      onRefresh={() => void query.refetch()}
      refreshing={query.isRefetching}>
      <PageHeader
        description="Review sender, batch provenance, laboratory status, and dispatch notes before accepting."
        eyebrow="Custody requests"
        title="Incoming transfers"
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

      {query.isLoading || query.isFetching ? (
        <ListSkeleton variant="transfer" wrappedInCard />
      ) : (
        <Card
          subtitle={`${query.data?.count ?? 0} requests`}
          title="Pending transfer requests">
          {query.error || events.length === 0 ? (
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
                  <Button onPress={() => void query.refetch()} variant="secondary">
                    Refresh queue
                  </Button>
                )
              }
              badge={appliedSearch || query.error ? 'No data found' : 'Queue clear'}
              message={
                appliedSearch
                  ? `No incoming transfers matched "${appliedSearch}".`
                  : 'Transfer requests will appear here once initiated.'
              }
              title="No transfers to show"
              variant={appliedSearch ? 'search' : 'transfer'}
            />
          ) : (
            <View style={styles.list}>
              {events.map((event) => (
                <TransferCard
                  actionLabel="Review"
                  event={event}
                  key={event.event_id}
                  onAction={() =>
                    router.push({
                      pathname: '/(collector)/incoming/[eventId]',
                      params: { eventId: event.event_id },
                    })
                  }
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
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
  },
});
