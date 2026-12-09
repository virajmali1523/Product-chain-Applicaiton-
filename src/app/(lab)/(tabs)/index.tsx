import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  ArrowRight,
  Beaker,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  FlaskConical,
  History,
} from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { labApi } from '@/api';
import type { LabTest } from '@/api/types';
import { LabTestCard } from '@/components/LabTestCard';
import { PortalHeader } from '@/components/PortalHeader';
import {
  DashboardHeroBanner,
  DonutChartCard,
  HorizontalBreakdownCard,
  SplitMetricCard,
  groupLabTestsByType,
  type DonutSegment,
  type SplitGaugeRow,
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

const ASSAY_BAR_COLORS = ['#1B4332', '#2563A6', '#287347', '#52B788'];

export default function LabDashboardScreen() {
  usePortalPermissionsPrompt();

  const dashboard = useQuery({
    queryKey: ['lab', 'dashboard'],
    queryFn: labApi.dashboard,
  });
  const requests = useQuery({
    queryKey: ['lab', 'requests', 'dashboard'],
    queryFn: () => labApi.requests({ page: 1 }),
  });
  const history = useQuery({
    queryKey: ['lab', 'history', 'dashboard'],
    queryFn: () => labApi.history({ page: 1 }),
  });

  const retry = () => {
    void dashboard.refetch();
    void requests.refetch();
    void history.refetch();
  };

  useFocusRefetch(retry);

  const isLoading =
    dashboard.isLoading ||
    requests.isLoading ||
    dashboard.isFetching ||
    requests.isFetching;
  const error = dashboard.error ?? requests.error;
  const counts = dashboard.data;
  const tests = requests.data?.results ?? [];
  const historyTests = history.data?.results ?? [];

  const pendingCount = counts?.pending ?? 0;
  const underTestingCount = counts?.under_testing ?? 0;
  const approvedCount = counts?.approved ?? counts?.approved_tests ?? 0;
  const rejectedCount = counts?.rejected ?? counts?.rejected_tests ?? 0;

  const activeWorkload = pendingCount + underTestingCount;
  const decidedTotal = approvedCount + rejectedCount;
  const totalTests = activeWorkload + decidedTotal;
  const passRate =
    decidedTotal > 0 ? Math.round((approvedCount / decidedTotal) * 100) : 0;

  // Deduplicate active + historical samples for accurate type & certificate telemetry.
  const combinedMap = new Map<string, LabTest>();
  for (const item of [...tests, ...historyTests]) {
    combinedMap.set(item.test_id, item);
  }
  const combinedTests = Array.from(combinedMap.values());

  const certifiedCount = combinedTests.filter((t) => t.certificate_available).length;
  const uncertifiedCount = Math.max(0, combinedTests.length - certifiedCount);

  let passMeasurements = 0;
  let flaggedMeasurements = 0;
  for (const t of combinedTests) {
    for (const m of t.measurements ?? []) {
      if (m.verdict === 'PASS') passMeasurements += 1;
      else flaggedMeasurements += 1;
    }
  }
  const totalMeasurements = passMeasurements + flaggedMeasurements;

  const donutSegments: DonutSegment[] = [
    {
      key: 'approved',
      label: 'Approved',
      value: approvedCount,
      color: '#287347',
      caption: `${approvedCount} sample${approvedCount === 1 ? '' : 's'} passed and certified`,
    },
    {
      key: 'under_testing',
      label: 'Under testing',
      value: underTestingCount,
      color: Palette.blue,
      caption: `${underTestingCount} assay${underTestingCount === 1 ? '' : 's'} currently running in lab`,
    },
    {
      key: 'pending',
      label: 'Pending review',
      value: pendingCount,
      color: Palette.amber,
      caption: `${pendingCount} newly assigned request${pendingCount === 1 ? '' : 's'} waiting to start`,
    },
    {
      key: 'rejected',
      label: 'Rejected',
      value: rejectedCount,
      color: Palette.red,
      caption: `${rejectedCount} sample${rejectedCount === 1 ? '' : 's'} rejected during QA review`,
    },
  ];

  const assayTypeItems = groupLabTestsByType(combinedTests, 4).map(
    (row, idx) => ({
      key: row.testType,
      label: row.testType,
      sublabel:
        row.pending > 0
          ? `${row.pending} active`
          : `${row.approved} approved`,
      value: row.total,
      formattedValue: `${row.total} ${row.total === 1 ? 'test' : 'tests'}`,
      color: ASSAY_BAR_COLORS[idx % ASSAY_BAR_COLORS.length],
    }),
  );

  const splitRows: SplitGaugeRow[] = [];
  if (combinedTests.length > 0) {
    splitRows.push({
      key: 'certificates',
      label: 'Lab certificate issuance',
      leftLabel: 'Certified',
      leftValue: certifiedCount,
      leftColor: '#287347',
      rightLabel: 'Awaiting file',
      rightValue: uncertifiedCount,
      rightColor: '#DCE5DF',
    });
  }
  if (totalMeasurements > 0) {
    splitRows.push({
      key: 'measurements',
      label: 'Recorded analyte verdicts',
      leftLabel: 'PASS',
      leftValue: passMeasurements,
      leftColor: Palette.forest,
      rightLabel: 'Fail / Inconclusive',
      rightValue: flaggedMeasurements,
      rightColor: Palette.amber,
    });
  }

  return (
    <ScreenLayout
      header={<PortalHeader portalTitle="Quality Testing Lab" />}
      inTabs
      onRefresh={retry}
      refreshing={
        dashboard.isRefetching || requests.isRefetching || history.isRefetching
      }>
      <PageHeader
        description="Review assigned samples, track assay pass rates, and issue signed lab certificates."
        eyebrow="Laboratory workspace"
        title="Quality testing dashboard"
      />

      {isLoading ? (
        <DashboardSkeleton cardVariant="lab" sectionCount={1} />
      ) : error ? (
        <Card
          subtitle="Assigned samples and laboratory testing queue"
          title="Quality testing overview">
          <EmptyState
            action={
              <Button onPress={retry} variant="secondary">
                Refresh
              </Button>
            }
            badge="No data found"
            message="No laboratory records are available to display right now."
            title="No test requests available"
            variant="lab"
          />
        </Card>
      ) : (
        <>
          <DashboardHeroBanner
            actions={[
              {
                label: 'Open test queue',
                icon: <ClipboardList color={Palette.forest} size={15} />,
                onPress: () => router.push('/(lab)/(tabs)/requests'),
                variant: 'primary',
              },
              {
                label: 'Test history',
                icon: <History color={Palette.white} size={15} />,
                onPress: () => router.push('/(lab)/(tabs)/history'),
                variant: 'ghost',
              },
            ]}
            badge={
              activeWorkload > 0
                ? `${activeWorkload} active samples in queue`
                : 'Laboratory queue clear'
            }
            headline={
              decidedTotal > 0
                ? `${passRate}% quality approval rate`
                : activeWorkload > 0
                  ? `${activeWorkload} sample${activeWorkload === 1 ? '' : 's'} queued for assay`
                  : 'Ready for incoming lab submissions'
            }
            metrics={[
              {
                label: 'Active queue',
                value: String(activeWorkload),
                hint: `${pendingCount} pending`,
                onPress: () => router.push('/(lab)/(tabs)/requests'),
              },
              {
                label: 'Pass rate',
                value: decidedTotal > 0 ? `${passRate}%` : '—',
                hint: `${approvedCount}/${decidedTotal || 0} decided`,
                onPress: () => router.push('/(lab)/(tabs)/history'),
              },
              {
                label: 'Certified',
                value: `${certifiedCount}/${combinedTests.length}`,
                hint: 'CoA files attached',
              },
            ]}
            rightIcon={<FlaskConical color={Palette.white} size={18} />}
            summary={
              totalTests > 0
                ? `${underTestingCount} under testing · ${approvedCount} approved · ${certifiedCount} with verified certificates`
                : 'When farmers or collectors submit batches, sample requests and assay telemetry appear here.'
            }
            tone={activeWorkload > 0 ? 'alert' : 'emerald'}
          />

          <DonutChartCard
            actions={
              <Pressable
                onPress={() => router.push('/(lab)/(tabs)/history')}
                style={styles.linkRow}>
                <Text style={styles.linkText}>History</Text>
                <ArrowRight color="#2F7B50" size={14} />
              </Pressable>
            }
            centerLabel={decidedTotal > 0 ? 'Approval rate' : 'Total assays'}
            centerValue={decidedTotal > 0 ? `${passRate}%` : totalTests}
            emptyLabel="No tests yet"
            segments={donutSegments}
            subtitle="Split across pending, active testing, approved, and rejected submissions"
            title="Assay queue & verdict split"
          />

          <HorizontalBreakdownCard
            emptyHint="Assigned and completed tests grouped by test type will display here."
            emptyTitle="No assay categories yet"
            items={assayTypeItems}
            subtitle="Volume across requested and completed test protocols"
            title="Assay workload by test type"
          />

          {splitRows.length > 0 ? (
            <SplitMetricCard
              rows={splitRows}
              subtitle="Certificate upload completion and analyte measurement outcomes"
              title="QA documentation & analytes"
            />
          ) : null}

          <StatGrid>
            <StatCard
              icon={<ClipboardList color={Palette.forest} size={15} />}
              label="Pending tests"
              onPress={() => router.push('/(lab)/(tabs)/requests')}
              value={pendingCount}
            />
            <StatCard
              icon={<Beaker color={Palette.forest} size={15} />}
              label="Under testing"
              onPress={() => router.push('/(lab)/(tabs)/requests')}
              value={underTestingCount}
            />
            <StatCard
              icon={<CheckCircle2 color={Palette.forest} size={15} />}
              label="Approved"
              onPress={() => router.push('/(lab)/(tabs)/history')}
              value={approvedCount}
            />
            <StatCard
              icon={<CircleAlert color={Palette.forest} size={15} />}
              label="Rejected"
              onPress={() => router.push('/(lab)/(tabs)/history')}
              value={rejectedCount}
            />
          </StatGrid>

          <Card
            actions={
              <Pressable
                onPress={() => router.push('/(lab)/(tabs)/requests')}
                style={styles.linkRow}>
                <Text style={styles.linkText}>View all</Text>
                <ArrowRight color="#2F7B50" size={14} />
              </Pressable>
            }
            subtitle="Latest requests assigned to your laboratory"
            title="Assigned test requests">
            {tests.length === 0 ? (
              <EmptyState
                action={
                  <Button
                    onPress={() => router.push('/(lab)/(tabs)/requests')}
                    variant="secondary">
                    Open requests queue
                  </Button>
                }
                badge="Queue clear"
                message="Assigned requests will appear when a participant submits a batch for testing."
                title="No test requests found"
                variant="lab"
              />
            ) : (
              <View style={styles.list}>
                {tests.slice(0, 6).map((test) => (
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
