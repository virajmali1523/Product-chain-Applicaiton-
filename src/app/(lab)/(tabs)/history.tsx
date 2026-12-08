import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { labApi } from '@/api';
import { LabTestCard } from '@/components/LabTestCard';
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
import { useFocusRefetch } from '@/hooks/useFocusRefetch';

const HISTORY_SORTS: SortOption[] = [
  { label: 'Newest', value: '-test_date' },
  { label: 'Oldest', value: 'test_date' },
  { label: 'Created', value: '-created_at' },
];

export default function LabHistoryScreen() {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [ordering, setOrdering] = useState('-test_date');
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['lab', 'history', appliedSearch, ordering, page],
    queryFn: () =>
      labApi.history({
        page,
        ordering,
        search: appliedSearch || undefined,
      }),
  });

  useFocusRefetch(() => {
    void query.refetch();
  });

  const applySearch = () => {
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const tests = query.data?.results ?? [];

  return (
    <ScreenLayout
      header={<PortalHeader portalTitle="Quality Testing Lab" />}
      inTabs
      onRefresh={() => void query.refetch()}
      refreshing={query.isRefetching}>
      <PageHeader
        description="Previously submitted test records for your laboratory."
        eyebrow="Completed work"
        title="Test history"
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
        placeholder="Batch ID, herb, or test type…"
        value={searchInput}
      />

      <SortBar
        onChange={(next) => {
          setPage(1);
          setOrdering(next);
        }}
        options={HISTORY_SORTS}
        value={ordering}
      />

      <Card
        subtitle={`${query.data?.count ?? 0} records`}
        title="Laboratory test history">
        {query.isLoading || query.isFetching ? (
          <ListSkeleton variant="lab" />
        ) : query.error || tests.length === 0 ? (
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
              ) : (
                <Button
                  onPress={() =>
                    query.error
                      ? void query.refetch()
                      : router.push('/(lab)/(tabs)/requests')
                  }
                  variant="secondary">
                  {query.error ? 'Refresh' : 'View assigned requests'}
                </Button>
              )
            }
            badge={appliedSearch || query.error ? 'No data found' : 'No history'}
            message={
              appliedSearch
                ? `No laboratory test history matched "${appliedSearch}".`
                : 'Completed and rejected laboratory tests will appear here.'
            }
            title="No test history"
            variant={appliedSearch ? 'search' : 'history'}
          />
        ) : (
          <View style={styles.list}>
            {tests.map((test) => (
              <LabTestCard
                key={test.test_id}
                onOpen={() =>
                  router.push({
                    pathname: '/(lab)/tests/[testId]',
                    params: { testId: test.test_id },
                  })
                }
                test={test}
              />
            ))}
            <PaginationBar
              count={query.data?.count ?? 0}
              disabled={query.isFetching}
              onChange={setPage}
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
