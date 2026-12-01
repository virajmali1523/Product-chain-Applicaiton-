import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ArrowRight, Boxes } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { collectorApi, getApiErrorMessage, participantsApi } from '@/api';
import { PortalHeader } from '@/components/PortalHeader';
import { useToast } from '@/components/ToastProvider';
import { TransferCard } from '@/components/TransferCard';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  FormWorkspaceSkeleton,
  PageHeader,
  ScreenLayout,
  SelectField,
} from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';
import { formatQuantity } from '@/utils/format';

export default function CollectorFactoryTransferScreen() {
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [batchId, setBatchId] = useState('');
  const [factoryId, setFactoryId] = useState('');
  const [location, setLocation] = useState('');
  const [remarks, setRemarks] = useState('');
  const [factorySearch, setFactorySearch] = useState('');
  const [message, setMessage] = useState('');

  const batches = useQuery({
    queryKey: ['collector', 'available'],
    queryFn: collectorApi.availableBatches,
  });
  const factories = useQuery({
    queryKey: ['participants', 'FACTORY', factorySearch],
    queryFn: () => participantsApi.list('FACTORY', factorySearch),
  });
  const history = useQuery({
    queryKey: ['collector', 'history'],
    queryFn: collectorApi.history,
  });

  const availableBatches = batches.data?.results ?? [];
  const factoryList = factories.data?.results ?? [];
  const historyEvents = history.data?.results ?? [];
  const selectedBatch = availableBatches.find((b) => b.batch_id === batchId);

  const mutation = useMutation({
    mutationFn: () => {
      if (!selectedBatch) {
        throw new Error('Choose a batch from your current inventory.');
      }
      if (!factoryId) {
        throw new Error('Choose a verified Factory.');
      }
      if (!location.trim()) {
        throw new Error('Enter a transfer location.');
      }
      return collectorApi.initiate({
        batch_id: selectedBatch.batch_id,
        to_party: Number(factoryId),
        quantity: selectedBatch.available_quantity,
        transfer_location: location.trim(),
        remarks,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['collector'] });
      setBatchId('');
      setFactoryId('');
      setLocation('');
      setRemarks('');
      setMessage('');
      notify(
        'Factory transfer initiated. Custody updates after Factory receipt.',
      );
    },
    onError: (error) => setMessage(getApiErrorMessage(error)),
  });

  const retryAll = () => {
    void batches.refetch();
    void factories.refetch();
    void history.refetch();
  };

  useFocusRefetch(retryAll);

  const isLoading =
    batches.isLoading ||
    factories.isLoading ||
    history.isLoading ||
    batches.isFetching ||
    factories.isFetching ||
    history.isFetching;
  const error = batches.error ?? factories.error ?? history.error;

  const batchOptions = availableBatches.map((b) => ({
    label: `${b.herb_name} · ${b.batch_id}`,
    subtitle: `${formatQuantity(b.available_quantity)} ${b.unit}`,
    value: b.batch_id,
  }));

  const factoryOptions = factoryList.map((f) => ({
    label: f.profile_name,
    subtitle: f.profile_registration_number
      ? `Reg: ${f.profile_registration_number}`
      : f.name,
    value: String(f.id),
  }));

  return (
    <ScreenLayout
      header={<PortalHeader portalTitle="Collector Portal" />}
      inTabs
      onRefresh={retryAll}
      refreshing={
        batches.isRefetching || factories.isRefetching || history.isRefetching
      }>
      <PageHeader
        description="Select a batch and an approved Factory to initiate a full-batch transfer."
        eyebrow="Factory dispatch"
        title="Transfer to factory"
      />

      {isLoading ? (
        <FormWorkspaceSkeleton recentVariant="transfer" />
      ) : error ? (
        <ErrorState message={getApiErrorMessage(error)} onRetry={retryAll} />
      ) : (
        <>
          <Card
            subtitle="Custody changes only after the recipient acknowledges receipt."
            title="Initiate a transfer">
            <View style={styles.formStack}>
              <SelectField
                hint={
                  batchOptions.length === 0
                    ? 'No eligible inventory is available.'
                    : undefined
                }
                label="Available batch"
                onSelect={setBatchId}
                options={batchOptions}
                placeholder="Select an owned batch"
                required
                value={batchId}
              />

              {selectedBatch ? (
                <View style={styles.fullBatchBanner}>
                  <Boxes color={Palette.amberText} size={16} />
                  <Text style={styles.fullBatchText}>
                    Full batch transfer:{' '}
                    {formatQuantity(selectedBatch.available_quantity)}{' '}
                    {selectedBatch.unit}
                  </Text>
                </View>
              ) : null}

              <FormField
                autoCapitalize="none"
                label="Filter verified factories"
                onChangeText={setFactorySearch}
                placeholder="Search factory or contact name"
                value={factorySearch}
              />

              <SelectField
                hint={
                  factoryOptions.length === 0
                    ? 'No verified Factory accounts matched.'
                    : undefined
                }
                label="Factory recipient"
                onSelect={setFactoryId}
                options={factoryOptions}
                placeholder="Choose an approved Factory"
                required
                value={factoryId}
              />

              <FormField
                label="Transfer location"
                onChangeText={setLocation}
                placeholder="Factory gate or dispatch city"
                required
                value={location}
              />

              <FormField
                label="Dispatch details"
                multiline
                onChangeText={setRemarks}
                placeholder="Vehicle, seal, or packaging notes…"
                value={remarks}
              />

              {message ? <ErrorState message={message} /> : null}

              <Button
                disabled={
                  batchOptions.length === 0 || factoryOptions.length === 0
                }
                fullWidth
                iconRight={<ArrowRight color={Palette.white} size={15} />}
                loading={mutation.isPending}
                onPress={() => mutation.mutate()}>
                {mutation.isPending
                  ? 'Initiating…'
                  : 'Initiate factory transfer'}
              </Button>
            </View>
          </Card>

          <Card
            subtitle="Recent transfers associated with your account"
            title="Transfer status & history">
            {historyEvents.length === 0 ? (
              <EmptyState
                message="Transfer history will appear here once recorded."
                title="No transfers to show"
              />
            ) : (
              <View style={styles.list}>
                {historyEvents.map((event) => (
                  <TransferCard
                    event={event}
                    key={event.event_id}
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
        </>
      )}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  formStack: {
    gap: 16,
  },
  fullBatchBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.amberBorder,
    backgroundColor: '#FFF9EB',
  },
  fullBatchText: {
    color: Palette.amberText,
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  list: {
    gap: 12,
  },
});
