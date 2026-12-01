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

export default function CollectorIncomingScreen() {
  const query = useQuery({
    queryKey: ['collector', 'incoming'],
    queryFn: collectorApi.pendingTransfers,
  });

  useFocusRefetch(() => {
    void query.refetch();
  });

  const events = query.data?.results ?? [];

  return (
    <ScreenLayout
      header={<PortalHeader portalTitle="Collector Portal" />}
      inTabs
      onRefresh={() => void query.refetch()}
      refreshing={query.isRefetching}>
      <PageHeader
        description="Review sender, batch provenance, laboratory status, and dispatch notes before accepting."
        eyebrow="Custody requests"
        title="Incoming transfers"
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
          subtitle={`${query.data?.count ?? 0} requests`}
          title="Pending transfer requests">
          {events.length === 0 ? (
            <EmptyState
              message="Transfer requests will appear here once initiated."
              title="No transfers to show"
            />
          ) : (
            <View style={styles.list}>
              {events.map((event) => (
                <TransferCard
                  actionLabel="Review"
                  event={event}
                  key={event.event_id}
                  onAction={() =>
                    router.push({
                      pathname: '/(collector)/incoming/[eventId]',
                      params: { eventId: event.event_id },
                    })
                  }
                  onPressBatch={() =>
                    router.push({
                      pathname: '/batch/[batchId]',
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
