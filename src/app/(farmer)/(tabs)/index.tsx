import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  Clock3,
  Leaf,
  Plus,
  Sprout,
  Truck,
} from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { farmerApi } from '@/api';
import { BatchCard } from '@/components/BatchCard';
import { PortalHeader } from '@/components/PortalHeader';
import {
  DashboardHeroBanner,
  DonutChartCard,
  HorizontalBreakdownCard,
  SplitMetricCard,
  formatCompactMetric,
  groupHerbsByVolume,
  summarizeBatchVolume,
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

const HERB_BAR_COLORS = ['#1B4332', '#286247', '#3E8E63', '#52B788'];

export default function FarmerDashboardScreen() {
  usePortalPermissionsPrompt();

  const countsQuery = useQuery({
    queryKey: ['farmer', 'dashboard'],
    queryFn: farmerApi.dashboard,
  });
  const batchesQuery = useQuery({
    queryKey: ['farmer', 'batches', 'recent'],
    queryFn: () => farmerApi.batches({ page: 1 }),
  });

  const retry = () => {
    void countsQuery.refetch();
    void batchesQuery.refetch();
  };

  useFocusRefetch(retry);

  const isLoading =
    countsQuery.isLoading ||
    batchesQuery.isLoading ||
    countsQuery.isFetching ||
    batchesQuery.isFetching;
  const error = countsQuery.error ?? batchesQuery.error;
  const counts = countsQuery.data;
  const batches = batchesQuery.data?.results ?? [];

  const totalBatches = counts?.total_batches ?? 0;
  const registered = counts?.registered ?? 0;
  const approved = counts?.approved ?? 0;
  const rejected = counts?.rejected ?? 0;
  const inPipeline = Math.max(0, totalBatches - registered - approved - rejected);
  const approvalRate =
    totalBatches > 0 ? Math.round((approved / totalBatches) * 100) : 0;

  const volumeSummary = summarizeBatchVolume(batches, 'quantity');
  const gacpCount = batches.filter((b) => b.gacp_attested).length;
  const nonGacpCount = Math.max(0, batches.length - gacpCount);
  const gacpPct =
    batches.length > 0 ? Math.round((gacpCount / batches.length) * 100) : 0;
  const cultivatedCount = batches.filter(
    (b) => b.source_type === 'CULTIVATED',
  ).length;
  const wildCount = batches.filter(
    (b) => b.source_type === 'WILD_COLLECTED',
  ).length;

  const donutSegments: DonutSegment[] = [
    {
      key: 'approved',
      label: 'Approved',
      value: approved,
      color: '#287347',
      caption: `${approved} batch${approved === 1 ? '' : 'es'} cleared lab quality verification`,
    },
    {
      key: 'pipeline',
      label: 'In custody / lab',
      value: inPipeline,
      color: Palette.blue,
      caption: `${inPipeline} batch${inPipeline === 1 ? '' : 'es'} progressing through transfers or lab assay`,
    },
    {
      key: 'registered',
      label: 'Registered',
      value: registered,
      color: Palette.amber,
      caption: `${registered} batch${registered === 1 ? '' : 'es'} ready to initiate transfer or lab test`,
    },
    {
      key: 'rejected',
      label: 'Rejected',
      value: rejected,
      color: Palette.red,
      caption: `${rejected} batch${rejected === 1 ? '' : 'es'} failed quality or transfer review`,
    },
  ];

  const herbBreakdown = groupHerbsByVolume(batches, 'quantity', 4).map(
    (item, idx) => ({
      key: `${item.herbName}-${item.unit}`,
      label: item.herbName,
      sublabel: `${item.batchCount} ${item.batchCount === 1 ? 'batch' : 'batches'}`,
      value: item.totalQuantity,
      formattedValue: `${formatCompactMetric(item.totalQuantity)} ${item.unit}`,
      color: HERB_BAR_COLORS[idx % HERB_BAR_COLORS.length],
    }),
  );

  return (
    <ScreenLayout
      header={<PortalHeader portalTitle="Farmer Portal" />}
      inTabs
      onRefresh={retry}
      refreshing={countsQuery.isRefetching || batchesQuery.isRefetching}>
      <PageHeader
        description="Track harvest volume, GACP compliance, and real-time custody status across your batches."
        eyebrow="Farmer workspace"
        title="Harvest overview"
      />

      {isLoading ? (
        <DashboardSkeleton cardVariant="batch" sectionCount={1} />
      ) : error ? (
        <Card
          subtitle="Registered harvest batches and custody overview"
          title="Harvest overview">
          <EmptyState
            action={
              <Button onPress={retry} variant="secondary">
                Refresh
              </Button>
            }
            badge="No data found"
            message="No harvest records are available to display right now."
            title="No harvest data available"
            variant="batch"
          />
        </Card>
      ) : (
        <>
          <DashboardHeroBanner
            actions={[
              {
                label: 'Register batch',
                icon: <Plus color={Palette.forest} size={15} />,
                onPress: () => router.push('/(farmer)/batches/new'),
                variant: 'primary',
              },
              {
                label: 'Custody transfers',
                icon: <Truck color={Palette.white} size={15} />,
                onPress: () => router.push('/(farmer)/(tabs)/transfers'),
                variant: 'ghost',
              },
            ]}
            badge="Live harvest telemetry"
            headline={
              totalBatches > 0
                ? `${formatCompactMetric(volumeSummary.total)} ${volumeSummary.unit} harvest volume`
                : 'Ready to register your first harvest'
            }
            metrics={[
              {
                label: 'Batches',
                value: String(totalBatches),
                hint: `${registered} awaiting step`,
                onPress: () => router.push('/(farmer)/(tabs)/batches'),
              },
              {
                label: 'Approval',
                value: totalBatches > 0 ? `${approvalRate}%` : '—',
                hint: `${approved} approved`,
              },
              {
                label: 'GACP rate',
                value: batches.length > 0 ? `${gacpPct}%` : '—',
                hint: `${gacpCount}/${batches.length} attested`,
              },
            ]}
            rightIcon={<Sprout color={Palette.white} size={18} />}
            summary={
              totalBatches > 0
                ? `${approved} approved · ${inPipeline} in supply pipeline · ${registered} newly registered`
                : 'Register cultivated or wild-collected medicinal batches to begin end-to-end traceability.'
            }
          />

          <DonutChartCard
            actions={
              <Pressable
                onPress={() => router.push('/(farmer)/(tabs)/batches')}
                style={styles.linkRow}>
                <Text style={styles.linkText}>Batches</Text>
                <ArrowRight color="#2F7B50" size={14} />
              </Pressable>
            }
            centerLabel="Total batches"
            centerValue={totalBatches}
            emptyLabel="No batches yet"
            segments={donutSegments}
            subtitle="Distribution across registered, pipeline, approved, and rejected batches"
            title="Batch custody & quality mix"
          />

          <HorizontalBreakdownCard
            emptyHint="Register a harvest batch to see quantity breakdown by botanical species."
            emptyTitle="No herb volume recorded yet"
            items={herbBreakdown}
            subtitle="Recent registered harvest quantity grouped by herb"
            title="Harvest volume by herb"
          />

          {batches.length > 0 ? (
            <SplitMetricCard
              rows={[
                {
                  key: 'gacp',
                  label: 'GACP attestation coverage',
                  leftLabel: 'Attested',
                  leftValue: gacpCount,
                  leftColor: '#287347',
                  rightLabel: 'Not attested',
                  rightValue: nonGacpCount,
                  rightColor: '#D6E2DA',
                },
                {
                  key: 'source',
                  label: 'Harvest sourcing method',
                  leftLabel: 'Cultivated',
                  leftValue: cultivatedCount,
                  leftColor: Palette.forest,
                  rightLabel: 'Wild collected',
                  rightValue: wildCount,
                  rightColor: Palette.sage,
                },
              ]}
              subtitle="Compliance & origin profile across recent batches"
              title="Harvest compliance profile"
            />
          ) : null}

          <StatGrid>
            <StatCard
              icon={<Boxes color={Palette.forest} size={15} />}
              label="Total registered"
              onPress={() => router.push('/(farmer)/(tabs)/batches')}
              value={totalBatches}
            />
            <StatCard
              caption="Awaiting next step"
              icon={<Clock3 color={Palette.forest} size={15} />}
              label="Registered"
              onPress={() => router.push('/(farmer)/(tabs)/batches')}
              value={registered}
            />
            <StatCard
              icon={<CheckCircle2 color={Palette.forest} size={15} />}
              label="Approved"
              onPress={() => router.push('/(farmer)/(tabs)/batches')}
              value={approved}
            />
            <StatCard
              icon={<Leaf color={Palette.forest} size={15} />}
              label="Rejected"
              onPress={() => router.push('/(farmer)/(tabs)/batches')}
              value={rejected}
            />
          </StatGrid>

          <Card
            actions={
              <Pressable
                onPress={() => router.push('/(farmer)/(tabs)/batches')}
                style={styles.linkRow}>
                <Text style={styles.linkText}>View all</Text>
                <ArrowRight color="#2F7B50" size={14} />
              </Pressable>
            }
            subtitle="Your latest registered harvest records"
            title="Recent batches">
            {batches.length === 0 ? (
              <EmptyState
                action={
                  <Button
                    iconLeft={<Plus color={Palette.white} size={15} />}
                    onPress={() => router.push('/(farmer)/batches/new')}>
                    Register new batch
                  </Button>
                }
                badge="No records yet"
                message="Batches you register will appear here with real-time custody status."
                title="No batches yet"
                variant="batch"
              />
            ) : (
              <View style={styles.list}>
                {batches.slice(0, 6).map((batch) => (
                  <BatchCard
                    batch={batch}
                    key={batch.batch_id}
                    onPress={() =>
                      router.push({
                        pathname: '/(farmer)/batches/[batchId]',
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
