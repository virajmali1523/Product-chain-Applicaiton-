import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { getApiErrorMessage, labApi } from '@/api';
import { LabTestCard } from '@/components/LabTestCard';
import { PortalHeader } from '@/components/PortalHeader';
import { PaginationBar, SearchBar } from '@/components/SearchBar';
import {
  Card,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  ScreenLayout,
} from '@/components/ui';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';

export default function LabRequestsScreen() {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['lab', 'requests', appliedSearch, page],
    queryFn: () =>
      labApi.requests({
        page,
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

      <Card
        subtitle={`${query.data?.count ?? 0} records`}
        title="Assigned requests">
        {query.isLoading || query.isFetching ? (
          <ListSkeleton variant="lab" />
        ) : query.error ? (
          <ErrorState
            message={getApiErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        ) : tests.length === 0 ? (
          <EmptyState
            message="Assigned requests will appear when a participant submits a batch for testing."
            title="No test requests found"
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
