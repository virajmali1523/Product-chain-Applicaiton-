import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  Clock3,
  Leaf,
  Plus,
} from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { farmerApi } from '@/api';
import { BatchCard } from '@/components/BatchCard';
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

  return (
    <ScreenLayout
      header={<PortalHeader portalTitle="Farmer Portal" />}
      inTabs
      onRefresh={retry}
      refreshing={countsQuery.isRefetching || batchesQuery.isRefetching}>
      <PageHeader
        actions={
          <Button
            fullWidth
            iconLeft={<Plus color={Palette.white} size={16} />}
            onPress={() => router.push('/(farmer)/batches/new')}>
            Register new batch
          </Button>
        }
        description="Track harvest records and the latest custody status of your batches."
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
          <StatGrid>
            <StatCard
              icon={<Boxes color={Palette.forest} size={15} />}
              label="Total registered"
              onPress={() => router.push('/(farmer)/(tabs)/batches')}
              value={counts?.total_batches ?? 0}
            />
            <StatCard
              caption="Awaiting next step"
              icon={<Clock3 color={Palette.forest} size={15} />}
              label="Registered"
              onPress={() => router.push('/(farmer)/(tabs)/batches')}
              value={counts?.registered ?? 0}
            />
            <StatCard
              icon={<CheckCircle2 color={Palette.forest} size={15} />}
              label="Approved"
              onPress={() => router.push('/(farmer)/(tabs)/batches')}
              value={counts?.approved ?? 0}
            />
            <StatCard
              icon={<Leaf color={Palette.forest} size={15} />}
              label="Rejected"
              onPress={() => router.push('/(farmer)/(tabs)/batches')}
              value={counts?.rejected ?? 0}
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
