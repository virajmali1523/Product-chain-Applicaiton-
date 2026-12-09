import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  ArrowRight,
  Boxes,
  Factory,
  PackageCheck,
  QrCode,
  Truck,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { factoryApi, getApiErrorMessage } from '@/api';
import type { TransferEvent } from '@/api/types';
import { ManufacturingCard } from '@/components/ManufacturingCard';
import { PortalHeader } from '@/components/PortalHeader';
import { useToast } from '@/components/ToastProvider';
import { TransferCard } from '@/components/TransferCard';
import {
  DashboardHeroBanner,
  DonutChartCard,
  HorizontalBreakdownCard,
  SplitMetricCard,
  VerticalColumnChartCard,
  buildManufacturingYieldSeries,
  formatCompactMetric,
  groupHerbsByVolume,
  parseNumeric,
  summarizeBatchVolume,
  type DonutSegment,
} from '@/components/dashboard';
import {
  Button,
  Card,
  ConfirmDialog,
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
import { formatQuantity } from '@/utils/format';

const STOCK_BAR_COLORS = ['#1B4332', '#286247', '#3E8E63', '#52B788'];

export default function FactoryDashboardScreen() {
  usePortalPermissionsPrompt();

  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [confirmEvent, setConfirmEvent] = useState<TransferEvent | null>(null);

  const dashboard = useQuery({
    queryKey: ['factory', 'dashboard'],
    queryFn: factoryApi.dashboard,
  });
  const incoming = useQuery({
    queryKey: ['factory', 'incoming'],
    queryFn: () => factoryApi.pendingTransfers(),
  });
  const inventory = useQuery({
    queryKey: ['factory', 'inventory'],
    queryFn: () => factoryApi.availableBatches(),
  });
  const records = useQuery({
    queryKey: ['factory', 'manufacturing'],
    queryFn: () => factoryApi.manufacturingRecords(),
  });
  const products = useQuery({
    queryKey: ['factory', 'products'],
    queryFn: () => factoryApi.products(),
  });

  const queries = [dashboard, incoming, inventory, records, products];

  const receiveMutation = useMutation({
    mutationFn: (eventId: string) => factoryApi.receiveTransfer(eventId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['factory'] });
      await queryClient.invalidateQueries({ queryKey: ['collector'] });
      notify('Batch received. Custody has been updated.');
    },
    onError: (error) => notify(getApiErrorMessage(error), 'error'),
  });

  const retry = () => {
    queries.forEach((q) => void q.refetch());
  };

  useFocusRefetch(retry);

  const isLoading = queries.some((q) => q.isLoading || q.isFetching);
  const error = queries.find((q) => q.error)?.error;
  const incomingEvents = incoming.data?.results ?? [];
  const inventoryBatches = inventory.data?.results ?? [];
  const manufacturingList = records.data?.results ?? [];
  const productsList = products.data?.results ?? [];

  const incomingCount = incoming.data?.count ?? incomingEvents.length;
  const inventoryCount = inventory.data?.count ?? inventoryBatches.length;
  const manufacturingTotal =
    dashboard.data?.manufacturing_records ?? manufacturingList.length;
  const productsCount = products.data?.count ?? productsList.length;

  const completedRuns =
    dashboard.data?.completed ??
    manufacturingList.filter(
      (r) => (r.status || '').toUpperCase() === 'COMPLETED',
    ).length;
  const inProgressRuns =
    dashboard.data?.in_progress ??
    manufacturingList.filter((r) => {
      const st = (r.status || '').toUpperCase();
      return st === 'IN_PROGRESS' || st === 'DRAFT';
    }).length;

  let totalInput = 0;
  let totalOutput = 0;
  for (const rec of manufacturingList) {
    totalInput += parseNumeric(rec.input_quantity);
    totalOutput += parseNumeric(rec.output_quantity);
  }
  const avgYieldPct =
    totalInput > 0 ? Math.round((totalOutput / totalInput) * 100) : 0;

  const stockSummary = summarizeBatchVolume(
    inventoryBatches,
    'available_quantity',
  );
  const qrReadyProducts = productsList.filter((p) =>
    Boolean(p.qr_code_image),
  ).length;
  const missingQrProducts = Math.max(0, productsList.length - qrReadyProducts);

  const pipelineTotal =
    completedRuns + inProgressRuns + incomingCount + inventoryCount;

  const donutSegments: DonutSegment[] = [
    {
      key: 'completed',
      label: 'Completed runs',
      value: completedRuns,
      color: '#287347',
      caption: `${completedRuns} production run${completedRuns === 1 ? '' : 's'} ready for product packaging`,
    },
    {
      key: 'in_progress',
      label: 'Active / draft runs',
      value: inProgressRuns,
      color: Palette.blue,
      caption: `${inProgressRuns} run${inProgressRuns === 1 ? '' : 's'} currently in processing`,
    },
    {
      key: 'inventory',
      label: 'Available inputs',
      value: inventoryCount,
      color: Palette.forest,
      caption: `${inventoryCount} raw herb batch${inventoryCount === 1 ? '' : 'es'} ready in factory store`,
    },
    {
      key: 'incoming',
      label: 'Incoming deliveries',
      value: incomingCount,
      color: Palette.amber,
      caption: `${incomingCount} collector shipment${incomingCount === 1 ? '' : 's'} awaiting receipt`,
    },
  ];

  const yieldSeries = buildManufacturingYieldSeries(manufacturingList, 5);

  const stockMixItems = groupHerbsByVolume(
    inventoryBatches,
    'available_quantity',
    4,
  ).map((item, idx) => ({
    key: `${item.herbName}-${item.unit}`,
    label: item.herbName,
    sublabel: `${item.batchCount} ${item.batchCount === 1 ? 'batch' : 'batches'}`,
    value: item.totalQuantity,
    formattedValue: `${formatCompactMetric(item.totalQuantity)} ${item.unit}`,
    color: STOCK_BAR_COLORS[idx % STOCK_BAR_COLORS.length],
  }));

  return (
    <>
      <ScreenLayout
        header={<PortalHeader portalTitle="Factory Portal" />}
        inTabs
        onRefresh={retry}
        refreshing={queries.some((q) => q.isRefetching)}>
        <PageHeader
          description="Monitor conversion yield, incoming raw materials, manufacturing runs, and finished QR SKUs."
          eyebrow="Factory workspace"
          title="Factory operations"
        />

        {isLoading ? (
          <DashboardSkeleton
            cardVariant="transfer"
            secondaryVariant="batch"
            sectionCount={2}
          />
        ) : error ? (
          <Card
            subtitle="Incoming deliveries, input inventory, and manufacturing runs"
            title="Factory overview">
            <EmptyState
              action={
                <Button onPress={retry} variant="secondary">
                  Refresh
                </Button>
              }
              badge="No data found"
              message="No factory operations data is available to display right now."
              title="No factory data available"
              variant="manufacturing"
            />
          </Card>
        ) : (
          <>
            <DashboardHeroBanner
              actions={[
                {
                  label: 'Manufacturing runs',
                  icon: <Factory color={Palette.forest} size={15} />,
                  onPress: () =>
                    router.push('/(factory)/(tabs)/manufacturing'),
                  variant: 'primary',
                },
                {
                  label: 'Products & QR',
                  icon: <QrCode color={Palette.white} size={15} />,
                  onPress: () => router.push('/(factory)/(tabs)/products'),
                  variant: 'ghost',
                },
              ]}
              badge={
                incomingCount > 0
                  ? `${incomingCount} incoming batch${incomingCount === 1 ? '' : 'es'} waiting`
                  : 'Production cockpit'
              }
              headline={
                avgYieldPct > 0
                  ? `${avgYieldPct}% average conversion yield`
                  : productsCount > 0
                    ? `${productsCount} traceable product SKU${productsCount === 1 ? '' : 's'}`
                    : 'Factory floor ready for batches'
              }
              metrics={[
                {
                  label: 'Raw stock',
                  value: `${formatCompactMetric(stockSummary.total)} ${stockSummary.unit}`,
                  hint: `${inventoryCount} inputs`,
                  onPress: () => router.push('/(factory)/(tabs)/inventory'),
                },
                {
                  label: 'Avg yield',
                  value: avgYieldPct > 0 ? `${avgYieldPct}%` : '—',
                  hint: `${completedRuns} completed`,
                  onPress: () =>
                    router.push('/(factory)/(tabs)/manufacturing'),
                },
                {
                  label: 'QR SKUs',
                  value: `${qrReadyProducts}/${productsCount}`,
                  hint: 'Consumer ready',
                  onPress: () => router.push('/(factory)/(tabs)/products'),
                },
              ]}
              rightIcon={<Factory color={Palette.white} size={18} />}
              summary={
                manufacturingTotal > 0
                  ? `${completedRuns} completed runs · ${inProgressRuns} in progress · ${incomingCount} incoming collector shipments`
                  : 'Receive verified raw herb deliveries from Collectors to launch manufacturing runs and generate QR codes.'
              }
              tone={incomingCount > 0 ? 'alert' : 'emerald'}
            />

            <DonutChartCard
              actions={
                <Pressable
                  onPress={() => router.push('/(factory)/(tabs)/manufacturing')}
                  style={styles.linkRow}>
                  <Text style={styles.linkText}>Runs</Text>
                  <ArrowRight color="#2F7B50" size={14} />
                </Pressable>
              }
              centerLabel="Pipeline items"
              centerValue={pipelineTotal}
              emptyLabel="No pipeline yet"
              segments={donutSegments}
              subtitle="End-to-end balance of incoming deliveries, raw inputs, and manufacturing runs"
              title="Production & supply pipeline"
            />

            <VerticalColumnChartCard
              emptyHint="Create a manufacturing run to compare raw input against finished output yield."
              emptyTitle="No manufacturing yield data yet"
              points={yieldSeries}
              primaryColor={Palette.forest}
              primaryLabel="Output qty"
              secondaryColor="#B7DFC7"
              secondaryLabel="Input qty"
              subtitle="Tap any run column to inspect conversion output vs input"
              title="Manufacturing input vs output"
            />

            <HorizontalBreakdownCard
              emptyHint="Received herb batches available for production will appear here by weight."
              emptyTitle="No raw material stock yet"
              items={stockMixItems}
              subtitle="Available factory raw materials grouped by herb"
              title="Raw material stock mix"
            />

            {productsList.length > 0 || manufacturingTotal > 0 ? (
              <SplitMetricCard
                rows={[
                  ...(manufacturingTotal > 0
                    ? [
                        {
                          key: 'runs',
                          label: 'Manufacturing completion rate',
                          leftLabel: 'Completed',
                          leftValue: completedRuns,
                          leftColor: '#287347',
                          rightLabel: 'In progress / Draft',
                          rightValue: inProgressRuns,
                          rightColor: Palette.blue,
                        },
                      ]
                    : []),
                  ...(productsList.length > 0
                    ? [
                        {
                          key: 'qr',
                          label: 'Finished product QR readiness',
                          leftLabel: 'QR generated',
                          leftValue: qrReadyProducts,
                          leftColor: Palette.forest,
                          rightLabel: 'Pending QR',
                          rightValue: missingQrProducts,
                          rightColor: '#D6E2DA',
                        },
                      ]
                    : []),
                ]}
                subtitle="Run completion and finished SKU serialization progress"
                title="Output & serialization health"
              />
            ) : null}

            <StatGrid>
              <StatCard
                icon={<Truck color={Palette.forest} size={15} />}
                label="Incoming transfers"
                onPress={() => router.push('/(factory)/(tabs)/incoming')}
                value={incomingCount}
              />
              <StatCard
                icon={<Boxes color={Palette.forest} size={15} />}
                label="Available inputs"
                onPress={() => router.push('/(factory)/(tabs)/inventory')}
                value={inventoryCount}
              />
              <StatCard
                icon={<Factory color={Palette.forest} size={15} />}
                label="Manufacturing runs"
                onPress={() => router.push('/(factory)/(tabs)/manufacturing')}
                value={manufacturingTotal}
              />
              <StatCard
                icon={<PackageCheck color={Palette.forest} size={15} />}
                label="Products"
                onPress={() => router.push('/(factory)/(tabs)/products')}
                value={productsCount}
              />
            </StatGrid>

            <Card
              actions={
                <Pressable
                  onPress={() => router.push('/(factory)/(tabs)/incoming')}
                  style={styles.linkRow}>
                  <Text style={styles.linkText}>View incoming</Text>
                  <ArrowRight color="#2F7B50" size={14} />
                </Pressable>
              }
              subtitle="Acknowledge deliveries addressed to your Factory."
              title="Pending incoming batches">
              {incomingEvents.length === 0 ? (
                <EmptyState
                  action={
                    <Button
                      onPress={() => router.push('/(factory)/(tabs)/incoming')}
                      variant="secondary">
                      Open incoming queue
                    </Button>
                  }
                  badge="Queue clear"
                  message="A batch appears here after a Collector initiates a transfer to your account."
                  title="No incoming batches"
                  variant="transfer"
                />
              ) : (
                <View style={styles.list}>
                  {incomingEvents.slice(0, 5).map((event) => (
                    <TransferCard
                      actionLabel="Receive batch"
                      actionLoading={
                        receiveMutation.isPending &&
                        receiveMutation.variables === event.event_id
                      }
                      event={event}
                      key={event.event_id}
                      onAction={() => setConfirmEvent(event)}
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
                  onPress={() => router.push('/(factory)/(tabs)/manufacturing')}
                  style={styles.linkRow}>
                  <Text style={styles.linkText}>Open runs</Text>
                  <ArrowRight color="#2F7B50" size={14} />
                </Pressable>
              }
              subtitle="Production records created by your Factory"
              title="Recent manufacturing activity">
              {manufacturingList.length === 0 ? (
                <EmptyState
                  action={
                    <Button
                      onPress={() =>
                        router.push('/(factory)/(tabs)/manufacturing')
                      }
                      variant="secondary">
                      Open manufacturing
                    </Button>
                  }
                  badge="No runs yet"
                  message="Create a manufacturing record after receiving eligible raw-material batches."
                  title="No manufacturing records"
                  variant="manufacturing"
                />
              ) : (
                <View style={styles.list}>
                  {manufacturingList.slice(0, 5).map((record) => (
                    <ManufacturingCard
                      key={record.manufacturing_id}
                      onPress={() =>
                        router.push({
                          pathname: '/(factory)/manufacturing/[manufacturingId]',
                          params: {
                            manufacturingId: record.manufacturing_id,
                          },
                        })
                      }
                      record={record}
                    />
                  ))}
                </View>
              )}
            </Card>
          </>
        )}
      </ScreenLayout>

      <ConfirmDialog
        cancelLabel="Cancel"
        confirmLabel="Receive batch"
        loading={receiveMutation.isPending}
        message={
          confirmEvent
            ? `Confirm receipt of ${confirmEvent.herb_name} (${formatQuantity(confirmEvent.quantity)} ${confirmEvent.unit}) from ${confirmEvent.from_party_name}? Custody will transfer to your Factory.`
            : ''
        }
        onCancel={() => setConfirmEvent(null)}
        onConfirm={() => {
          if (!confirmEvent) return;
          const id = confirmEvent.event_id;
          setConfirmEvent(null);
          receiveMutation.mutate(id);
        }}
        title="Confirm batch receipt?"
        tone="primary"
        visible={confirmEvent !== null}
      />
    </>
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
