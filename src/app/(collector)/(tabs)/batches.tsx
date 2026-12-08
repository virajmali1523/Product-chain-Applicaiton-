import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { collectorApi } from '@/api';
import { BatchCard } from '@/components/BatchCard';
import { SortBar, type SortOption } from '@/components/ListControls';
import { PortalHeader } from '@/components/PortalHeader';
import { SearchBar } from '@/components/SearchBar';
import {
  Button,
  Card,
  EmptyState,
  ListSkeleton,
  PageHeader,
  ScreenLayout,
} from '@/components/ui';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';

const INVENTORY_SORTS: SortOption[] = [
  { label: 'Newest', value: '-created_at' },
  { label: 'Oldest', value: 'created_at' },
  { label: 'Herb A–Z', value: 'herb_name' },
];

export default function CollectorBatchesScreen() {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [ordering, setOrdering] = useState('-created_at');

  const query = useQuery({
    queryKey: ['collector', 'available', appliedSearch, ordering],
    queryFn: () =>
      collectorApi.availableBatches({
        search: appliedSearch || undefined,
        ordering,
      }),
  });

  useFocusRefetch(() => {
    void query.refetch();
  });

  const applySearch = () => setAppliedSearch(searchInput.trim());

  const batches = query.data?.results ?? [];

  return (
    <ScreenLayout
      header={<PortalHeader portalTitle="Collector Portal" />}
      inTabs
      onRefresh={() => void query.refetch()}
      refreshing={query.isRefetching}>
      <PageHeader
        description="Tap any batch to inspect harvest provenance, request lab testing, or initiate a factory handover."
        eyebrow="Owned inventory"
        title="Available batches"
      />

      <SearchBar
        onChangeText={(text) => {
          setSearchInput(text);
          if (!text.trim() && appliedSearch) setAppliedSearch('');
        }}
        onSubmit={applySearch}
        placeholder="Search batch ID, herb, district…"
        value={searchInput}
      />

      <SortBar
        onChange={setOrdering}
        options={INVENTORY_SORTS}
        value={ordering}
      />

      {query.isLoading || query.isFetching ? (
        <ListSkeleton variant="batch" wrappedInCard />
      ) : (
        <Card
          subtitle={`${query.data?.count ?? 0} batches`}
          title="Available inventory">
          {query.error || batches.length === 0 ? (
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
                        : router.push('/(collector)/(tabs)/incoming')
                    }
                    variant="secondary">
                    {query.error ? 'Refresh' : 'Check incoming requests'}
                  </Button>
                )
              }
              badge={appliedSearch || query.error ? 'No data found' : 'No inventory'}
              message={
                appliedSearch
                  ? `No batches matched "${appliedSearch}".`
                  : 'Accept an incoming transfer to add a batch to your inventory.'
              }
              title="No inventory available"
              variant={appliedSearch ? 'search' : 'batch'}
            />
          ) : (
            <View style={styles.list}>
              {batches.map((batch) => (
                <BatchCard
                  batch={batch}
                  key={batch.batch_id}
                  onPress={() =>
                    router.push({
                      pathname: '/batch/[batchId]',
                      params: { batchId: batch.batch_id },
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
