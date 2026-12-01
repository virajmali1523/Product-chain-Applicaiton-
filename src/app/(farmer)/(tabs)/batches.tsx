import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { farmerApi, getApiErrorMessage } from '@/api';
import { BatchCard } from '@/components/BatchCard';
import { PortalHeader } from '@/components/PortalHeader';
import { PaginationBar, SearchBar } from '@/components/SearchBar';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  ScreenLayout,
} from '@/components/ui';
import { Palette } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';

export default function FarmerBatchesScreen() {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['farmer', 'batches', appliedSearch, page],
    queryFn: () =>
      farmerApi.batches({
        search: appliedSearch || undefined,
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

      <Card
        subtitle={
          query.data
            ? `${query.data.count} records`
            : 'Harvest records from your account'
        }
        title="Batch register">
        {query.isLoading || query.isFetching ? (
          <ListSkeleton />
        ) : query.error ? (
          <ErrorState
            message={getApiErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        ) : batches.length === 0 ? (
          <EmptyState
            message="Try another search or register a new batch."
            title="No matching batches"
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
