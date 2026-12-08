import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { farmerApi } from '@/api';
import { BatchCard } from '@/components/BatchCard';
import { SortBar, type SortOption } from '@/components/ListControls';
import { PortalHeader } from '@/components/PortalHeader';
import { PaginationBar, SearchBar } from '@/components/SearchBar';
import {
  Button,
  Card,
  EmptyState,
  ListSkeleton,
  PageHeader,
  ScreenLayout,
} from '@/components/ui';
import { Palette } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';

const BATCH_SORTS: SortOption[] = [
  { label: 'Newest', value: '-created_at' },
  { label: 'Oldest', value: 'created_at' },
  { label: 'Herb A–Z', value: 'herb_name' },
];

export default function FarmerBatchesScreen() {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [ordering, setOrdering] = useState('-created_at');
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['farmer', 'batches', appliedSearch, ordering, page],
    queryFn: () =>
      farmerApi.batches({
        search: appliedSearch || undefined,
        ordering,
        page,
      }),
  });

  useFocusRefetch(() => {
    void query.refetch();
  });

  const applySearch = () => {
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const batches = query.data?.results ?? [];

  return (
    <ScreenLayout
      header={<PortalHeader portalTitle="Farmer Portal" />}
      inTabs
      onRefresh={() => void query.refetch()}
      refreshing={query.isRefetching}>
      <PageHeader
        actions={
          <Button
            fullWidth
            iconLeft={<Plus color={Palette.white} size={16} />}
            onPress={() => router.push('/(farmer)/batches/new')}>
            Register batch
          </Button>
        }
        description="Search and open your registered herb batches."
        eyebrow="Harvest records"
        title="My batches"
      />

      <SearchBar
        onChangeText={(text) => {
          setSearchInput(text);
          if (!text.trim() && appliedSearch) {
            setPage(1);
            setAppliedSearch('');
          }
        }}
        onSubmit={applySearch}
        placeholder="Search ID, herb, district…"
        value={searchInput}
      />

      <SortBar
        onChange={(next) => {
          setPage(1);
          setOrdering(next);
        }}
        options={BATCH_SORTS}
        value={ordering}
      />

      <Card
        subtitle={
          query.data
            ? `${query.data.count} records`
            : 'Harvest records from your account'
        }
        title="Batch register">
        {query.isLoading || query.isFetching ? (
          <ListSkeleton />
        ) : query.error || batches.length === 0 ? (
          <EmptyState
            action={
              appliedSearch ? (
                <Button
                  onPress={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                    setPage(1);
                  }}
                  variant="secondary">
                  Clear search
                </Button>
              ) : query.error ? (
                <Button
                  onPress={() => void query.refetch()}
                  variant="secondary">
                  Refresh
                </Button>
              ) : (
                <Button
                  iconLeft={<Plus color={Palette.white} size={15} />}
                  onPress={() => router.push('/(farmer)/batches/new')}>
                  Register batch
                </Button>
              )
            }
            badge={appliedSearch || query.error ? 'No data found' : 'No records yet'}
            message={
              appliedSearch
                ? `No batches matched "${appliedSearch}". Try another keyword or clear your search.`
                : 'Register your first herb harvest batch to begin traceability tracking.'
            }
            title={appliedSearch ? 'No matching batches' : 'No batches registered yet'}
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
                    pathname: '/(farmer)/batches/[batchId]',
                    params: { batchId: batch.batch_id },
                  })
                }
              />
            ))}
            <PaginationBar
              count={query.data?.count ?? 0}
              disabled={query.isFetching}
              onChange={(nextPage) => setPage(nextPage)}
              page={page}
            />
          </View>
        )}
      </Card>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
  },
});
