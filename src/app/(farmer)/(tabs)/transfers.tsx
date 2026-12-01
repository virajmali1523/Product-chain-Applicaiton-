import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { collectorApi, getApiErrorMessage } from '@/api';
import { PortalHeader } from '@/components/PortalHeader';
import { TransferCard } from '@/components/TransferCard';
import {
  Card,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  ScreenLayout,
} from '@/components/ui';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';

export default function FarmerTransfersScreen() {
  const query = useQuery({
    queryKey: ['farmer', 'transfers'],
    queryFn: collectorApi.history,
  });

  useFocusRefetch(() => {
    void query.refetch();
  });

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

      {query.isLoading || query.isFetching ? (
        <ListSkeleton variant="transfer" wrappedInCard />
      ) : query.error ? (
        <ErrorState
          message={getApiErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <Card
          subtitle={`${events.length} records on this page`}
          title="Transfer history">
          {events.length === 0 ? (
            <EmptyState
              message="Transfers initiated for your batches will appear here."
              title="No transfers yet"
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
