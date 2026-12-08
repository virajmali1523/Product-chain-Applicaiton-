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

export default function FarmerTransfersScreen() {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [ordering, setOrdering] = useState('-transfer_date');

  const query = useQuery({
    queryKey: ['farmer', 'transfers', appliedSearch, ordering],
    queryFn: () =>
      collectorApi.history({
        search: appliedSearch || undefined,
        ordering,
      }),
  });

  useFocusRefetch(() => {
    void query.refetch();
  });

  const applySearch = () => {
    setAppliedSearch(searchInput.trim());
  };

  const events = query.data?.results ?? [];

  return (
    <ScreenLayout
      header={<PortalHeader portalTitle="Farmer Portal" />}
      inTabs
      onRefresh={() => void query.refetch()}
      refreshing={query.isRefetching}>
      <PageHeader
        description="Review transfer requests and custody history associated with your account."
        eyebrow="Custody handovers"
        title="Batch transfers"
      />

      <SearchBar
        onChangeText={(text) => {
          setSearchInput(text);
          if (!text.trim() && appliedSearch) {
            setAppliedSearch('');
          }
        }}
        onSubmit={applySearch}
        placeholder="Search batch, herb, or party…"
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
          subtitle={`${events.length} records on this page`}
          title="Transfer history">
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
                  <Button
                    onPress={() =>
                      query.error
                        ? void query.refetch()
                        : router.push('/(farmer)/(tabs)/batches')
                    }
                    variant="secondary">
                    {query.error ? 'Refresh' : 'Inspect my batches'}
                  </Button>
                )
              }
              badge={appliedSearch || query.error ? 'No data found' : 'No history'}
              message={
                appliedSearch
                  ? `No transfers matched "${appliedSearch}".`
                  : 'Transfers initiated for your herb batches will appear here.'
              }
              title="No transfers yet"
              variant={appliedSearch ? 'search' : 'transfer'}
            />
          ) : (
            <View style={styles.list}>
              {events.map((event) => (
                <TransferCard
                  event={event}
                  key={event.event_id}
                  onPressBatch={() =>
                    router.push({
                      pathname: '/(farmer)/batches/[batchId]',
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
