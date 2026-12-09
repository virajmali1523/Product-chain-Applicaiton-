import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  ArrowRight,
  Boxes,
  ClipboardCheck,
  Inbox,
  PackageCheck,
  Truck,
} from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { collectorApi } from '@/api';
import { BatchCard } from '@/components/BatchCard';
import { PortalHeader } from '@/components/PortalHeader';
import { TransferCard } from '@/components/TransferCard';
import {
  DashboardHeroBanner,
  DonutChartCard,
  HorizontalBreakdownCard,
  VerticalColumnChartCard,
  formatCompactMetric,
  groupHerbsByVolume,
  summarizeBatchVolume,
  summarizeCollectorActivity,
  type DonutSegment,
} from '@/components/dashboard';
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

const CUSTODY_BAR_COLORS = ['#1B4332', '#286247', '#3B825B', '#52B788'];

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
  const historyEvents = history.data?.results ?? [];
  const historyCount = history.data?.count ?? historyEvents.length;

  const pendingTransfers = counts?.pending_transfers ?? 0;
  const acceptedTransfers = counts?.accepted_transfers ?? 0;
  const rejectedTransfers = historyEvents.filter(
    (ev) => (ev.status || '').toUpperCase() === 'REJECTED',
  ).length;
  const heldSummary = summarizeBatchVolume(availableBatches, 'available_quantity');

  const acceptanceDenominator = acceptedTransfers + rejectedTransfers;
  const acceptanceRate =
    acceptanceDenominator > 0
      ? Math.round((acceptedTransfers / acceptanceDenominator) * 100)
      : acceptedTransfers > 0
        ? 100
        : 0;

  const totalFlowCount =
    availableBatches.length +
    pendingTransfers +
    acceptedTransfers +
    rejectedTransfers;

  const donutSegments: DonutSegment[] = [
    {
      key: 'held',
      label: 'Held inventory',
      value: availableBatches.length,
      color: Palette.forest,
      caption: `${availableBatches.length} batch${availableBatches.length === 1 ? '' : 'es'} ready for factory dispatch`,
    },
    {
      key: 'accepted',
      label: 'Accepted receipts',
      value: acceptedTransfers,
      color: '#287347',
      caption: `${acceptedTransfers} custody handover${acceptedTransfers === 1 ? '' : 's'} verified and accepted`,
    },
    {
      key: 'pending',
      label: 'Pending incoming',
      value: pendingTransfers,
      color: Palette.amber,
      caption: `${pendingTransfers} incoming transfer${pendingTransfers === 1 ? '' : 's'} awaiting your review`,
    },
    {
      key: 'rejected',
      label: 'Rejected',
      value: rejectedTransfers,
      color: Palette.red,
      caption: `${rejectedTransfers} transfer${rejectedTransfers === 1 ? '' : 's'} declined during inspection`,
    },
  ];

  const activitySeries = summarizeCollectorActivity(
    [...historyEvents, ...pendingEvents],
    6,
  );

  const herbBreakdown = groupHerbsByVolume(
    availableBatches,
    'available_quantity',
    4,
  ).map((item, idx) => ({
    key: `${item.herbName}-${item.unit}`,
    label: item.herbName,
    sublabel: `${item.batchCount} ${item.batchCount === 1 ? 'batch' : 'batches'}`,
    value: item.totalQuantity,
    formattedValue: `${formatCompactMetric(item.totalQuantity)} ${item.unit}`,
    color: CUSTODY_BAR_COLORS[idx % CUSTODY_BAR_COLORS.length],
  }));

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
        description="Review incoming custody requests, inspect held inventory, and coordinate factory handovers."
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
          <DashboardHeroBanner
            actions={[
              {
                label: 'Transfer to factory',
                icon: <Truck color={Palette.forest} size={15} />,
                onPress: () =>
                  router.push('/(collector)/(tabs)/factory-transfers'),
                variant: 'primary',
              },
              {
                label: 'Incoming queue',
                icon: <Inbox color={Palette.white} size={15} />,
                onPress: () => router.push('/(collector)/(tabs)/incoming'),
                variant: 'ghost',
              },
            ]}
            badge={
              pendingTransfers > 0
                ? `${pendingTransfers} incoming awaiting action`
                : 'Custody operations live'
            }
            headline={
              availableBatches.length > 0
                ? `${formatCompactMetric(heldSummary.total)} ${heldSummary.unit} held in custody`
                : pendingTransfers > 0
                  ? `${pendingTransfers} pending handover${pendingTransfers === 1 ? '' : 's'} ready`
                  : 'Custody queue standing by'
            }
            metrics={[
              {
                label: 'Held stock',
                value: `${formatCompactMetric(heldSummary.total)} ${heldSummary.unit}`,
                hint: `${availableBatches.length} batches`,
                onPress: () => router.push('/(collector)/(tabs)/batches'),
              },
              {
                label: 'Incoming',
                value: String(pendingTransfers),
                hint: pendingTransfers > 0 ? 'Review now' : 'Queue clear',
                onPress: () => router.push('/(collector)/(tabs)/incoming'),
              },
              {
                label: 'Accepted',
                value:
                  acceptanceDenominator > 0
                    ? `${acceptanceRate}%`
                    : String(acceptedTransfers),
                hint: `${historyCount} total events`,
              },
            ]}
            rightIcon={<Truck color={Palette.white} size={18} />}
            summary={
              pendingTransfers > 0
                ? 'Review incoming batches promptly to keep chain-of-custody handovers moving to factories.'
                : `${acceptedTransfers} accepted receipts and ${historyCount} logged transfer events in your ledger.`
            }
            tone={pendingTransfers > 0 ? 'alert' : 'emerald'}
          />

          <DonutChartCard
            actions={
              <Pressable
                onPress={() => router.push('/(collector)/(tabs)/incoming')}
                style={styles.linkRow}>
                <Text style={styles.linkText}>Queue</Text>
                <ArrowRight color="#2F7B50" size={14} />
              </Pressable>
            }
            centerLabel="Flow items"
            centerValue={totalFlowCount}
            emptyLabel="No custody flow"
            segments={donutSegments}
            subtitle="Current balance between held batches, pending receipts, and verified transfers"
            title="Custody & transfer funnel"
          />

          <VerticalColumnChartCard
            emptyHint="Transfer events over recent dates will display here as daily columns."
            emptyTitle="No recent transfer activity"
            points={activitySeries}
            primaryColor={Palette.forestMid}
            primaryLabel="Transfer events"
            subtitle="Recent custody handovers grouped by transfer date"
            title="Transfer activity trend"
          />

          <HorizontalBreakdownCard
            emptyHint="Accepted herb batches held in your custody will appear here by volume."
            emptyTitle="No inventory held yet"
            items={herbBreakdown}
            subtitle="Available collector inventory grouped by herb"
            title="Held inventory mix"
          />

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
              value={pendingTransfers}
            />
            <StatCard
              icon={<PackageCheck color={Palette.forest} size={15} />}
              label="Accepted receipts"
              onPress={() => router.push('/(collector)/(tabs)/batches')}
              value={acceptedTransfers}
            />
            <StatCard
              icon={<Truck color={Palette.forest} size={15} />}
              label="Transfer events"
              onPress={() =>
                router.push('/(collector)/(tabs)/factory-transfers')
              }
              value={historyCount}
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
