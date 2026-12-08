import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  ArrowRight,
  Boxes,
  ClipboardCheck,
  PackageCheck,
  Truck,
} from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { collectorApi } from '@/api';
import { BatchCard } from '@/components/BatchCard';
import { PortalHeader } from '@/components/PortalHeader';
import { TransferCard } from '@/components/TransferCard';
import {
  Button,
  Card,
  DashboardSkeleton,
  EmptyState,
  PageHeader,
  ScreenLayout,
  StatCard,
  StatGrid,
} from '@/components/ui';
import { Palette } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';
import { usePortalPermissionsPrompt } from '@/hooks/usePortalPermissionsPrompt';

export default function CollectorDashboardScreen() {
  usePortalPermissionsPrompt();

  const dashboard = useQuery({
    queryKey: ['collector', 'dashboard'],
    queryFn: collectorApi.dashboard,
  });
  const incoming = useQuery({
    queryKey: ['collector', 'incoming'],
    queryFn: () => collectorApi.pendingTransfers(),
  });
  const available = useQuery({
    queryKey: ['collector', 'available'],
    queryFn: () => collectorApi.availableBatches(),
  });
  const history = useQuery({
    queryKey: ['collector', 'history'],
    queryFn: () => collectorApi.history(),
  });

  const retry = () => {
    void dashboard.refetch();
    void incoming.refetch();
    void available.refetch();
    void history.refetch();
  };

  useFocusRefetch(retry);

  const isLoading =
    dashboard.isLoading ||
    incoming.isLoading ||
    available.isLoading ||
    history.isLoading ||
    dashboard.isFetching ||
    incoming.isFetching ||
    available.isFetching ||
    history.isFetching;
  const error =
    dashboard.error ?? incoming.error ?? available.error ?? history.error;

  const counts = dashboard.data;
  const availableBatches = available.data?.results ?? [];
  const pendingEvents = incoming.data?.results ?? [];

  return (
    <ScreenLayout
      header={<PortalHeader portalTitle="Collector Portal" />}
      inTabs
      onRefresh={retry}
      refreshing={
        dashboard.isRefetching ||
        incoming.isRefetching ||
        available.isRefetching ||
        history.isRefetching
      }>
      <PageHeader
        actions={
          <Button
            fullWidth
            iconLeft={<Truck color={Palette.white} size={16} />}
            onPress={() => router.push('/(collector)/(tabs)/factory-transfers')}>
            Transfer to factory
          </Button>
        }
        description="Review incoming custody requests and prepare approved batches for factory handover."
        eyebrow="Collector workspace"
        title="Collector dashboard"
      />

      {isLoading ? (
        <DashboardSkeleton
          cardVariant="batch"
          secondaryVariant="transfer"
          sectionCount={2}
        />
      ) : error ? (
        <Card
          subtitle="Custody requests and batches held in your account"
          title="Collector overview">
          <EmptyState
            action={
              <Button onPress={retry} variant="secondary">
                Refresh
              </Button>
            }
            badge="No data found"
            message="No collector records are available to display right now."
            title="No collector data available"
            variant="transfer"
          />
        </Card>
      ) : (
        <>
          <StatGrid>
            <StatCard
              icon={<Boxes color={Palette.forest} size={15} />}
              label="Available batches"
              onPress={() => router.push('/(collector)/(tabs)/batches')}
              value={availableBatches.length}
            />
            <StatCard
              icon={<ClipboardCheck color={Palette.forest} size={15} />}
              label="Incoming requests"
              onPress={() => router.push('/(collector)/(tabs)/incoming')}
              value={counts?.pending_transfers ?? 0}
            />
            <StatCard
              icon={<PackageCheck color={Palette.forest} size={15} />}
              label="Accepted receipts"
              onPress={() => router.push('/(collector)/(tabs)/batches')}
              value={counts?.accepted_transfers ?? 0}
            />
            <StatCard
              icon={<Truck color={Palette.forest} size={15} />}
              label="Transfer events"
              onPress={() =>
                router.push('/(collector)/(tabs)/factory-transfers')
              }
              value={history.data?.count ?? 0}
            />
          </StatGrid>

          <Card
            actions={
              <Pressable
                onPress={() => router.push('/(collector)/(tabs)/incoming')}
                style={styles.linkRow}>
                <Text style={styles.linkText}>View requests</Text>
                <ArrowRight color="#2F7B50" size={14} />
              </Pressable>
            }
            subtitle="Accept or reject after verifying batch and sender details."
            title="Pending incoming transfers">
            {pendingEvents.length === 0 ? (
              <EmptyState
                action={
                  <Button
                    onPress={() => router.push('/(collector)/(tabs)/incoming')}
                    variant="secondary">
                    View incoming queue
                  </Button>
                }
                badge="Queue clear"
                message="Incoming custody transfer requests will appear here once initiated."
                title="No pending transfers"
                variant="transfer"
              />
            ) : (
              <View style={styles.list}>
                {pendingEvents.slice(0, 5).map((event) => (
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

          <Card
            actions={
              <Pressable
                onPress={() => router.push('/(collector)/(tabs)/batches')}
                style={styles.linkRow}>
                <Text style={styles.linkText}>View inventory</Text>
                <ArrowRight color="#2F7B50" size={14} />
              </Pressable>
            }
            subtitle="Batches currently held in your Collector custody"
            title="Available inventory">
            {availableBatches.length === 0 ? (
              <EmptyState
                action={
                  <Button
                    onPress={() => router.push('/(collector)/(tabs)/batches')}
                    variant="secondary">
                    Open inventory
                  </Button>
                }
                badge="No inventory"
                message="Batches appear in your inventory after you accept an incoming transfer."
                title="No available batches"
                variant="batch"
              />
            ) : (
              <View style={styles.list}>
                {availableBatches.slice(0, 5).map((batch) => (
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
        </>
      )}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  linkText: {
    color: '#2F7B50',
    fontSize: 13,
    fontWeight: '700',
  },
  list: {
    gap: 12,
  },
});
