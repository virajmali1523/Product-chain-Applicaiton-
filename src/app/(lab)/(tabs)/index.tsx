import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  ArrowRight,
  Beaker,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
} from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { labApi } from '@/api';
import { LabTestCard } from '@/components/LabTestCard';
import { PortalHeader } from '@/components/PortalHeader';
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

  const retry = () => {
    void dashboard.refetch();
    void requests.refetch();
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

  return (
    <ScreenLayout
      header={<PortalHeader portalTitle="Quality Testing Lab" />}
      inTabs
      onRefresh={retry}
      refreshing={dashboard.isRefetching || requests.isRefetching}>
      <PageHeader
        description="Review assigned samples, record test parameters, and complete laboratory decisions."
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
          <StatGrid>
            <StatCard
              icon={<ClipboardList color={Palette.forest} size={15} />}
              label="Pending tests"
              onPress={() => router.push('/(lab)/(tabs)/requests')}
              value={counts?.pending ?? 0}
            />
            <StatCard
              icon={<Beaker color={Palette.forest} size={15} />}
              label="Under testing"
              onPress={() => router.push('/(lab)/(tabs)/requests')}
              value={counts?.under_testing ?? 0}
            />
            <StatCard
              icon={<CheckCircle2 color={Palette.forest} size={15} />}
              label="Approved"
              onPress={() => router.push('/(lab)/(tabs)/history')}
              value={counts?.approved ?? 0}
            />
            <StatCard
              icon={<CircleAlert color={Palette.forest} size={15} />}
              label="Rejected"
              onPress={() => router.push('/(lab)/(tabs)/history')}
              value={counts?.rejected ?? 0}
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
