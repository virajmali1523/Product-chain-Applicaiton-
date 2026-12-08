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

const LAB_SORTS: SortOption[] = [
  { label: 'Newest', value: '-created_at' },
  { label: 'Oldest', value: 'created_at' },
  { label: 'Test date', value: '-test_date' },
];

export default function LabRequestsScreen() {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [ordering, setOrdering] = useState('-created_at');
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['lab', 'requests', appliedSearch, ordering, page],
    queryFn: () =>
      labApi.requests({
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
        description="Search by batch identifier or herb name and open a request to process it."
        eyebrow="Laboratory queue"
        title="Assigned tests"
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
        placeholder="Batch ID or herb…"
        value={searchInput}
      />

      <SortBar
        onChange={(next) => {
          setPage(1);
          setOrdering(next);
        }}
        options={LAB_SORTS}
        value={ordering}
      />

      <Card
        subtitle={`${query.data?.count ?? 0} records`}
        title="Assigned requests">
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
                <Button onPress={() => void query.refetch()} variant="secondary">
                  Refresh queue
                </Button>
              )
            }
            badge={appliedSearch || query.error ? 'No data found' : 'Queue clear'}
            message={
              appliedSearch
                ? `No test requests matched "${appliedSearch}".`
                : 'Assigned requests will appear when a participant submits a batch for testing.'
            }
            title={appliedSearch ? 'No matching test requests' : 'No test requests found'}
            variant={appliedSearch ? 'search' : 'lab'}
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
