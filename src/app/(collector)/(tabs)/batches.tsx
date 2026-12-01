import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { collectorApi, getApiErrorMessage } from '@/api';
import { BatchCard } from '@/components/BatchCard';
import { PortalHeader } from '@/components/PortalHeader';
import {
  Card,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  ScreenLayout,
} from '@/components/ui';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';

export default function CollectorBatchesScreen() {
  const query = useQuery({
    queryKey: ['collector', 'available'],
    queryFn: collectorApi.availableBatches,
  });

  useFocusRefetch(() => {
    void query.refetch();
  });

  const batches = query.data?.results ?? [];

  return (
    <ScreenLayout
      header={<PortalHeader portalTitle="Collector Portal" />}
      inTabs
      onRefresh={() => void query.refetch()}
      refreshing={query.isRefetching}>
      <PageHeader
        description="Tap any batch to inspect harvest provenance, lab results, and custody history."
        eyebrow="Owned inventory"
        title="Available batches"
      />

      {query.isLoading || query.isFetching ? (
        <ListSkeleton variant="batch" wrappedInCard />
      ) : query.error ? (
        <ErrorState
          message={getApiErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <Card
          subtitle={`${query.data?.count ?? 0} batches`}
          title="Available inventory">
          {batches.length === 0 ? (
            <EmptyState
              message="Accept an incoming transfer to add a batch to your inventory."
              title="No inventory available"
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
