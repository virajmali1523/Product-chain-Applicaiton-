import { zodResolver } from '@hookform/resolvers/zod';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { router } from 'expo-router';
import { Check, Plus, Square, SquareCheck, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import {
  factoryApi,
  getApiErrorMessage,
  type CreateManufacturingInput,
} from '@/api';
import type { ManufacturingRecord } from '@/api/types';
import { SegmentedTabs, SortBar, type SortOption } from '@/components/ListControls';
import { ManufacturingCard } from '@/components/ManufacturingCard';
import { PortalHeader } from '@/components/PortalHeader';
import { SearchBar } from '@/components/SearchBar';
import { useToast } from '@/components/ToastProvider';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FormField,
  FormWorkspaceSkeleton,
  ListSkeleton,
  PageHeader,
  ScreenLayout,
  StatusBadge,
} from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';
import { formatQuantity } from '@/utils/format';

interface ParameterPair {
  name: string;
  value: string;
}

const manufacturingSchema = z.object({
  product_name: z.string().min(2, 'Enter the planned product name.'),
  process_date: z.string().min(1, 'Enter the process date (YYYY-MM-DD).'),
  process_description: z.string().min(2, 'Describe the process.'),
  output_quantity: z
    .string()
    .refine(
      (value) => Number(value) > 0,
      'Output quantity must be greater than zero.',
    ),
  remarks: z.string(),
  facility_line: z.string(),
  shift: z.string(),
  standard_operating_procedure: z.string(),
  solvent_method: z.string(),
  target_yield_ratio: z.string(),
  quality_control_lead: z.string(),
});

type ManufacturingFormValues = z.infer<typeof manufacturingSchema>;

function makeDefaults(): ManufacturingFormValues {
  return {
    product_name: '',
    process_date: new Date().toISOString().slice(0, 10),
    process_description: '',
    output_quantity: '',
    remarks: '',
    facility_line: '',
    shift: '',
    standard_operating_procedure: '',
    solvent_method: '',
    target_yield_ratio: '',
    quality_control_lead: '',
  };
}

function serializeParameters(pairs: ParameterPair[]): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const pair of pairs) {
    const key = pair.name.trim();
    const rawVal = pair.value.trim();
    if (!key || !rawVal) continue;
    const numeric = Number(rawVal);
    if (!Number.isNaN(numeric) && rawVal !== '') {
      result[key] = numeric;
    } else if (rawVal.toLowerCase() === 'true') {
      result[key] = true;
    } else if (rawVal.toLowerCase() === 'false') {
      result[key] = false;
    } else {
      result[key] = rawVal;
    }
  }
  return result;
}

const MANUFACTURING_SORTS: SortOption[] = [
  { label: 'Newest', value: '-process_date' },
  { label: 'Oldest', value: 'process_date' },
  { label: 'Product A–Z', value: 'product_name' },
];

export default function FactoryManufacturingScreen() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'records' | 'create'>('records');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [ordering, setOrdering] = useState('-process_date');
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [parameters, setParameters] = useState<ParameterPair[]>([
    { name: '', value: '' },
  ]);
  const [cancelTarget, setCancelTarget] = useState<ManufacturingRecord | null>(
    null,
  );

  const batchesQuery = useQuery({
    queryKey: ['factory', 'inventory'],
    queryFn: () => factoryApi.availableBatches(),
  });
  const recordsQuery = useQuery({
    queryKey: ['factory', 'manufacturing', appliedSearch, ordering],
    queryFn: () =>
      factoryApi.manufacturingRecords({
        search: appliedSearch || undefined,
        ordering,
      }),
    placeholderData: keepPreviousData,
  });

  const form = useForm<ManufacturingFormValues>({
    resolver: zodResolver(manufacturingSchema),
    defaultValues: makeDefaults(),
  });

  const batches = batchesQuery.data?.results ?? [];
  const records = recordsQuery.data?.results ?? [];
  const selectedBatches = batches.filter((b) => Boolean(selected[b.batch_id]));
  const units = [...new Set(selectedBatches.map((b) => b.unit))];
  const inputMismatch = units.length > 1;

  useEffect(() => {
    if (inputMismatch) {
      notify(
        'Selected batches have different units. Select inputs with matching units to continue.',
        'error',
      );
    }
  }, [inputMismatch, notify]);

  const create = useMutation({
    mutationFn: async ({
      values,
      draft,
    }: {
      values: ManufacturingFormValues;
      draft: boolean;
    }) => {
      if (selectedBatches.length === 0) {
        throw new Error('Select at least one approved input batch.');
      }
      if (inputMismatch) {
        throw new Error('Selected batches must use the same unit.');
      }
      const input: CreateManufacturingInput = {
        product_name: values.product_name,
        process_date: values.process_date,
        process_description: values.process_description,
        output_quantity: values.output_quantity,
        unit: units[0],
        remarks: values.remarks,
        facility_line: values.facility_line,
        shift: values.shift,
        standard_operating_procedure: values.standard_operating_procedure,
        solvent_method: values.solvent_method,
        target_yield_ratio: values.target_yield_ratio,
        process_parameters: serializeParameters(parameters),
        quality_control_lead: values.quality_control_lead,
        save_as_draft: draft,
        input_batches: selectedBatches.map((batch) => ({
          batch_id: batch.batch_id,
          quantity_used: selected[batch.batch_id],
        })),
      };
      return factoryApi.createManufacturing(input);
    },
    onSuccess: async (record, variables) => {
      await queryClient.invalidateQueries({ queryKey: ['factory'] });
      setSelected({});
      setParameters([{ name: '', value: '' }]);
      form.reset(makeDefaults());
      notify(
        variables.draft
          ? 'Manufacturing draft saved. Stock is not reserved.'
          : `Manufacturing run ${record.manufacturing_id} completed.`,
      );
    },
    onError: (error) => notify(getApiErrorMessage(error), 'error'),
  });

  const lifecycle = useMutation({
    mutationFn: ({ id, complete }: { id: string; complete: boolean }) =>
      complete
        ? factoryApi.completeManufacturing(id)
        : factoryApi.cancelManufacturing(id),
    onSuccess: async (_record, variables) => {
      await queryClient.invalidateQueries({ queryKey: ['factory'] });
      notify(
        variables.complete
          ? 'Draft completed and input inventory consumed.'
          : 'Manufacturing draft cancelled.',
      );
    },
    onError: (error) => notify(getApiErrorMessage(error), 'error'),
  });

  const retryAll = () => {
    void batchesQuery.refetch();
    void recordsQuery.refetch();
  };

  useFocusRefetch(retryAll);

  const error = batchesQuery.error ?? recordsQuery.error;

  const updateParam = (
    index: number,
    key: keyof ParameterPair,
    val: string,
  ) => {
    setParameters((curr) =>
      curr.map((item, idx) => (idx === index ? { ...item, [key]: val } : item)),
    );
  };

  return (
    <>
      <ScreenLayout
        header={<PortalHeader portalTitle="Factory Portal" />}
        inTabs
        onRefresh={retryAll}
        refreshing={batchesQuery.isRefetching || recordsQuery.isRefetching}>
        <PageHeader
          description="Select received, lab-approved inputs and record a draft or completed production run."
          eyebrow="Production records"
          title="Manufacturing"
        />

        {((batchesQuery.isLoading && !batchesQuery.data) ||
          (recordsQuery.isLoading && !recordsQuery.data)) ? (
          <FormWorkspaceSkeleton recentVariant="batch" />
        ) : !batchesQuery.data && !recordsQuery.data && error ? (
          <Card
            subtitle="Production runs and input batch records"
            title="Manufacturing records">
            <EmptyState
              action={
                <Button onPress={retryAll} variant="secondary">
                  Refresh
                </Button>
              }
              badge="No data found"
              message="No manufacturing data is available to display right now."
              title="No manufacturing data available"
              variant="manufacturing"
            />
          </Card>
        ) : (
          <>
            <SegmentedTabs
              onChange={setActiveTab}
              tabs={[
                {
                  label: 'Production runs',
                  value: 'records',
                  count: recordsQuery.data?.count ?? records.length,
                },
                { label: 'New run', value: 'create' },
              ]}
              value={activeTab}
            />

            {activeTab === 'create' ? (
              <Card
                subtitle="Drafts do not reserve stock; completing a run consumes the selected input quantities."
                title="Create manufacturing record">
              <View style={styles.formStack}>
                <Controller
                  control={form.control}
                  name="product_name"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormField
                      error={form.formState.errors.product_name?.message}
                      label="Product / formulation name"
                      onBlur={onBlur}
                      onChangeText={onChange}
                      required
                      value={value}
                    />
                  )}
                />

                <View style={styles.rowFields}>
                  <View style={styles.halfField}>
                    <Controller
                      control={form.control}
                      name="process_date"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <FormField
                          error={form.formState.errors.process_date?.message}
                          hint="YYYY-MM-DD"
                          label="Manufacturing date"
                          onBlur={onBlur}
                          onChangeText={onChange}
                          required
                          value={value}
                        />
                      )}
                    />
                  </View>
                  <View style={styles.halfField}>
                    <Controller
                      control={form.control}
                      name="output_quantity"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <FormField
                          error={form.formState.errors.output_quantity?.message}
                          keyboardType="decimal-pad"
                          label={`Output${units[0] ? ` (${units[0]})` : ''}`}
                          onBlur={onBlur}
                          onChangeText={onChange}
                          required
                          value={value}
                        />
                      )}
                    />
                  </View>
                </View>

                <View style={styles.rowFields}>
                  <View style={styles.halfField}>
                    <Controller
                      control={form.control}
                      name="facility_line"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <FormField
                          label="Facility line"
                          onBlur={onBlur}
                          onChangeText={onChange}
                          value={value}
                        />
                      )}
                    />
                  </View>
                  <View style={styles.halfField}>
                    <Controller
                      control={form.control}
                      name="shift"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <FormField
                          label="Shift"
                          onBlur={onBlur}
                          onChangeText={onChange}
                          value={value}
                        />
                      )}
                    />
                  </View>
                </View>

                <Controller
                  control={form.control}
                  name="standard_operating_procedure"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormField
                      label="SOP reference"
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value}
                    />
                  )}
                />

                <View style={styles.rowFields}>
                  <View style={styles.halfField}>
                    <Controller
                      control={form.control}
                      name="solvent_method"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <FormField
                          label="Solvent / method"
                          onBlur={onBlur}
                          onChangeText={onChange}
                          value={value}
                        />
                      )}
                    />
                  </View>
                  <View style={styles.halfField}>
                    <Controller
                      control={form.control}
                      name="target_yield_ratio"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <FormField
                          label="Target yield ratio"
                          onBlur={onBlur}
                          onChangeText={onChange}
                          value={value}
                        />
                      )}
                    />
                  </View>
                </View>

                <Controller
                  control={form.control}
                  name="quality_control_lead"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormField
                      label="Quality-control lead"
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value}
                    />
                  )}
                />

                <Controller
                  control={form.control}
                  name="process_description"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormField
                      error={form.formState.errors.process_description?.message}
                      label="Process description"
                      multiline
                      onBlur={onBlur}
                      onChangeText={onChange}
                      required
                      value={value}
                    />
                  )}
                />

                <View style={styles.paramSection}>
                  <View style={styles.paramHeader}>
                    <View style={styles.paramCopy}>
                      <Text style={styles.selectorTitle}>
                        Process parameters (optional)
                      </Text>
                      <Text style={styles.selectorSub}>
                        Add measured values such as temperature, duration, or
                        moisture.
                      </Text>
                    </View>
                    <Button
                      iconLeft={<Plus color={Palette.ink} size={14} />}
                      onPress={() =>
                        setParameters((curr) => [
                          ...curr,
                          { name: '', value: '' },
                        ])
                      }
                      style={styles.addParamBtn}
                      variant="secondary">
                      Add
                    </Button>
                  </View>

                  {parameters.map((pair, idx) => (
                    <View key={idx} style={styles.paramCard}>
                      <View style={styles.paramRowTop}>
                        <Text style={styles.paramLabel}>
                          Parameter #{idx + 1}
                        </Text>
                        {parameters.length > 1 ? (
                          <Pressable
                            onPress={() =>
                              setParameters((curr) =>
                                curr.filter((_, rowIdx) => rowIdx !== idx),
                              )
                            }
                            style={styles.removeRowBtn}>
                            <Trash2 color={Palette.red} size={14} />
                            <Text style={styles.removeRowText}>Remove</Text>
                          </Pressable>
                        ) : null}
                      </View>
                      <View style={styles.rowFields}>
                        <View style={styles.halfField}>
                          <FormField
                            label="Parameter name"
                            onChangeText={(val) => updateParam(idx, 'name', val)}
                            placeholder="e.g. Temperature (C)"
                            value={pair.name}
                          />
                        </View>
                        <View style={styles.halfField}>
                          <FormField
                            label="Value"
                            onChangeText={(val) =>
                              updateParam(idx, 'value', val)
                            }
                            placeholder="e.g. 65"
                            value={pair.value}
                          />
                        </View>
                      </View>
                    </View>
                  ))}
                </View>

                <Controller
                  control={form.control}
                  name="remarks"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormField
                      label="Remarks"
                      multiline
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value}
                    />
                  )}
                />

                <View style={styles.selectorHeader}>
                  <Text style={styles.selectorTitle}>Select input batches</Text>
                  <Text style={styles.selectorSub}>
                    Choose actual quantities used. Selected batches must share
                    the same unit.
                  </Text>
                </View>

                {batches.length === 0 ? (
                  <EmptyState
                    action={
                      <Button
                        onPress={() => router.push('/(factory)/(tabs)/incoming')}
                        variant="secondary">
                        Review incoming batches
                      </Button>
                    }
                    badge="No inventory"
                    compact
                    message="Receive a transfer and ensure the batch has approved laboratory results before manufacturing."
                    title="No eligible input batches"
                    variant="batch"
                  />
                ) : (
                  <View style={styles.batchList}>
                    {batches.map((batch) => {
                      const isChecked = Boolean(selected[batch.batch_id]);
                      return (
                        <View
                          key={batch.batch_id}
                          style={[
                            styles.batchSelectCard,
                            isChecked && styles.batchSelectCardActive,
                          ]}>
                          <Pressable
                            onPress={() => {
                              const next = { ...selected };
                              if (isChecked) {
                                delete next[batch.batch_id];
                              } else {
                                next[batch.batch_id] = batch.available_quantity;
                              }
                              setSelected(next);
                            }}
                            style={styles.batchToggleRow}>
                            {isChecked ? (
                              <SquareCheck color={Palette.forest} size={20} />
                            ) : (
                              <Square color={Palette.muted} size={20} />
                            )}
                            <View style={styles.batchCopy}>
                              <Text style={styles.batchName}>
                                {batch.herb_name}
                              </Text>
                              <Text style={styles.batchSub}>
                                {batch.batch_id} · Available:{' '}
                                {formatQuantity(batch.available_quantity)}{' '}
                                {batch.unit}
                              </Text>
                            </View>
                            <StatusBadge value={batch.status} />
                          </Pressable>

                          {isChecked ? (
                            <FormField
                              keyboardType="decimal-pad"
                              label={`Quantity used (${batch.unit})`}
                              onChangeText={(val) =>
                                setSelected({
                                  ...selected,
                                  [batch.batch_id]: val,
                                })
                              }
                              value={selected[batch.batch_id]}
                            />
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                )}

                <View style={styles.submitRow}>
                  <Button
                    disabled={
                      create.isPending ||
                      selectedBatches.length === 0 ||
                      inputMismatch
                    }
                    onPress={() =>
                      void form.handleSubmit((values) =>
                        create.mutate({ values, draft: true }),
                      )()
                    }
                    style={styles.draftBtn}
                    variant="secondary">
                    Save draft
                  </Button>
                  <Button
                    disabled={
                      create.isPending ||
                      selectedBatches.length === 0 ||
                      inputMismatch
                    }
                    iconLeft={<Check color={Palette.white} size={15} />}
                    loading={create.isPending}
                    onPress={() =>
                      void form.handleSubmit((values) =>
                        create.mutate({ values, draft: false }),
                      )()
                    }
                    style={styles.completeBtn}>
                    {create.isPending ? 'Saving…' : 'Complete run'}
                  </Button>
                </View>
              </View>
            </Card>
            ) : (
              <>
                <SearchBar
                  onChangeText={(text) => {
                    setSearchInput(text);
                    if (!text.trim() && appliedSearch) setAppliedSearch('');
                  }}
                  onSubmit={() => setAppliedSearch(searchInput.trim())}
                  placeholder="Search run ID or product name…"
                  value={searchInput}
                />

                <SortBar
                  onChange={setOrdering}
                  options={MANUFACTURING_SORTS}
                  value={ordering}
                />

                <Card
                  subtitle={`${recordsQuery.data?.count ?? 0} records · Tap a run for details`}
                  title="Manufacturing records">
                  {recordsQuery.isLoading || recordsQuery.isFetching ? (
                    <ListSkeleton variant="batch" />
                  ) : recordsQuery.error || records.length === 0 ? (
                    <EmptyState
                      action={
                        appliedSearch ? (
                          <Button
                            onPress={() => {
                              setSearchInput('');
                              setAppliedSearch('');
                            }}
                            variant="secondary">
                            Clear search
                          </Button>
                        ) : (
                          <Button
                            iconLeft={<Plus color={Palette.white} size={15} />}
                            onPress={() => setActiveTab('create')}>
                            Create new run
                          </Button>
                        )
                      }
                      badge={appliedSearch ? 'No data found' : 'No runs yet'}
                      message={
                        appliedSearch
                          ? `No manufacturing runs matched "${appliedSearch}".`
                          : 'Create a manufacturing record after receiving eligible raw-material batches.'
                      }
                      title="No manufacturing records"
                      variant={appliedSearch ? 'search' : 'manufacturing'}
                    />
                  ) : (
                    <View style={styles.recordList}>
                      {records.map((record) => (
                        <ManufacturingCard
                          key={record.manufacturing_id}
                          onAction={(rec, complete) => {
                            if (complete) {
                              lifecycle.mutate({
                                id: rec.manufacturing_id,
                                complete: true,
                              });
                            } else {
                              setCancelTarget(rec);
                            }
                          }}
                          onPress={() =>
                            router.push({
                              pathname: '/(factory)/manufacturing/[manufacturingId]',
                              params: {
                                manufacturingId: record.manufacturing_id,
                              },
                            })
                          }
                          record={record}
                          workingId={
                            lifecycle.isPending
                              ? lifecycle.variables?.id
                              : undefined
                          }
                        />
                      ))}
                    </View>
                  )}
                </Card>
              </>
            )}
          </>
        )}
      </ScreenLayout>

      <ConfirmDialog
        cancelLabel="Keep draft"
        confirmLabel="Cancel run"
        loading={lifecycle.isPending}
        message={
          cancelTarget
            ? `Cancel draft manufacturing run "${cancelTarget.product_name}" (${cancelTarget.manufacturing_id})? This cannot be undone.`
            : ''
        }
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (!cancelTarget) return;
          const id = cancelTarget.manufacturing_id;
          setCancelTarget(null);
          lifecycle.mutate({ id, complete: false });
        }}
        title="Cancel manufacturing draft?"
        tone="danger"
        visible={cancelTarget !== null}
      />
    </>
  );
}

const styles = StyleSheet.create({
  formStack: {
    gap: 16,
  },
  rowFields: {
    flexDirection: 'row',
    gap: 10,
  },
  halfField: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  paramSection: {
    gap: 10,
  },
  paramHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  paramCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  addParamBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
  },
  paramCard: {
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surfaceMuted,
    gap: 10,
  },
  paramRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  paramLabel: {
    color: Palette.forest,
    fontSize: 12,
    fontWeight: '700',
  },
  removeRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  removeRowText: {
    color: Palette.red,
    fontSize: 12,
    fontWeight: '600',
  },
  selectorHeader: {
    gap: 3,
    marginTop: 4,
  },
  selectorTitle: {
    color: Palette.forest,
    fontSize: 14,
    fontWeight: '700',
  },
  selectorSub: {
    color: Palette.muted,
    fontSize: 12,
  },
  batchList: {
    gap: 10,
  },
  batchSelectCard: {
    padding: 14,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.paper,
    gap: 10,
  },
  batchSelectCardActive: {
    borderColor: '#76B58B',
    backgroundColor: '#F3FAF5',
  },
  batchToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  batchCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  batchName: {
    color: Palette.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  batchSub: {
    color: Palette.muted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  submitRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  draftBtn: {
    flex: 0.42,
    minWidth: 0,
  },
  completeBtn: {
    flex: 0.58,
    minWidth: 0,
  },
  recordList: {
    gap: 12,
  },
});
