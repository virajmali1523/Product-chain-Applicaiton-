import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { getApiErrorMessage, labApi } from '@/api';
import { LabTestCard } from '@/components/LabTestCard';
import { PortalHeader } from '@/components/PortalHeader';
import { PaginationBar } from '@/components/SearchBar';
import {
  Card,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  ScreenLayout,
} from '@/components/ui';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';

export default function LabHistoryScreen() {
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['lab', 'history', page],
    queryFn: () => labApi.history({ page }),
  });

  useFocusRefetch(() => {
    void query.refetch();
  });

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

      <Card
        subtitle={`${query.data?.count ?? 0} records`}
        title="Laboratory test history">
        {query.isLoading || query.isFetching ? (
          <ListSkeleton variant="lab" />
        ) : query.error ? (
          <ErrorState
            message={getApiErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        ) : tests.length === 0 ? (
          <EmptyState
            message="Completed and rejected laboratory tests will appear here."
            title="No test history"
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
