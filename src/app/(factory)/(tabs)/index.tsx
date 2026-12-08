import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  ArrowRight,
  Boxes,
  Factory,
  PackageCheck,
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
  const manufacturingList = records.data?.results ?? [];

  return (
    <>
      <ScreenLayout
        header={<PortalHeader portalTitle="Factory Portal" />}
        inTabs
        onRefresh={retry}
        refreshing={queries.some((q) => q.isRefetching)}>
        <PageHeader
          description="Receive approved herb batches, manage manufacturing runs, and create finished products."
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
            <StatGrid>
              <StatCard
                icon={<Truck color={Palette.forest} size={15} />}
                label="Incoming transfers"
                onPress={() => router.push('/(factory)/(tabs)/incoming')}
                value={incoming.data?.count ?? 0}
              />
              <StatCard
                icon={<Boxes color={Palette.forest} size={15} />}
                label="Available inputs"
                onPress={() => router.push('/(factory)/(tabs)/inventory')}
                value={inventory.data?.count ?? 0}
              />
              <StatCard
                icon={<Factory color={Palette.forest} size={15} />}
                label="Manufacturing runs"
                onPress={() => router.push('/(factory)/(tabs)/manufacturing')}
                value={dashboard.data?.manufacturing_records ?? 0}
              />
              <StatCard
                icon={<PackageCheck color={Palette.forest} size={15} />}
                label="Products"
                onPress={() => router.push('/(factory)/(tabs)/products')}
                value={products.data?.count ?? 0}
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
                      onPress={() => router.push('/(factory)/(tabs)/manufacturing')}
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
