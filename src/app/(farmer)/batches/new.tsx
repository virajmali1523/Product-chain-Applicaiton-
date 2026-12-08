import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import {
  ArrowRight,
  Camera,
  LocateFixed,
  UploadCloud,
  X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import { farmerApi, getApiErrorMessage, type BatchInput } from '@/api';
import { DetailHeader } from '@/components/DetailHeader';
import { useToast } from '@/components/ToastProvider';
import {
  Button,
  Card,
  ErrorState,
  FormField,
  PageHeader,
  ScreenLayout,
  SelectField,
  SwitchField,
} from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';
import { getGrantedDeviceLocation } from '@/utils/deviceLocation';
import { imageAssetToUpload } from '@/utils/media';

const batchSchema = z.object({
  herb_name: z.string().trim().min(2, 'Enter the herb name.'),
  botanical_name: z.string().trim().min(2, 'Enter the botanical name.'),
  plant_part: z.string(),
  cultivar: z.string(),
  quality_grade: z.string(),
  description: z.string(),
  packaging_details: z.string(),
  drying_notes: z.string(),
  gacp_attested: z.boolean(),
  quantity: z
    .string()
    .refine((value) => Number(value) > 0, 'Quantity must be greater than zero.'),
  unit: z.string().min(1, 'Enter a unit.'),
  source_type: z.enum(['CULTIVATED', 'WILD_COLLECTED']),
  collection_date: z.string().min(1, 'Enter a harvest date (YYYY-MM-DD).'),
  collection_time: z.string().min(1, 'Enter a harvest time (HH:MM).'),
  latitude: z.string(),
  longitude: z.string(),
  collection_address: z.string().min(2, 'Enter the origin address.'),
  village: z.string().min(1, 'Enter the village.'),
  district: z.string().min(1, 'Enter the district.'),
  state: z.string().min(1, 'Enter the state.'),
  remarks: z.string(),
});

type BatchFormValues = z.infer<typeof batchSchema>;

function currentTimeString(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export default function RegisterBatchScreen() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState('');

  const form = useForm<BatchFormValues>({
    resolver: zodResolver(batchSchema),
    defaultValues: {
      herb_name: '',
      botanical_name: '',
      plant_part: '',
      cultivar: '',
      quality_grade: '',
      description: '',
      packaging_details: '',
      drying_notes: '',
      gacp_attested: false,
      quantity: '',
      unit: 'kg',
      source_type: 'CULTIVATED',
      collection_date: new Date().toISOString().slice(0, 10),
      collection_time: currentTimeString(),
      latitude: '',
      longitude: '',
      collection_address: '',
      village: '',
      district: '',
      state: '',
      remarks: '',
    },
  });

  const mutation = useMutation({
    mutationFn: (input: BatchInput) => farmerApi.createBatch(input),
    onSuccess: async (batch) => {
      try {
        for (const [index, asset] of photos.slice(0, 8).entries()) {
          const uploadFile = imageAssetToUpload(asset, index);
          const label =
            asset.fileName || `harvest-photo-${index + 1}.jpg`;
          await farmerApi.uploadEvidence(
            batch.batch_id,
            uploadFile,
            'PHOTO',
            label,
          );
        }
      } catch (error) {
        await queryClient.invalidateQueries({ queryKey: ['farmer'] });
        const errMsg = getApiErrorMessage(error);
        setMessage(
          `Batch ${batch.batch_id} was registered, but evidence upload failed: ${errMsg}`,
        );
        notify(
          'Batch saved, but at least one evidence file failed to upload. Open the batch to retry.',
          'error',
        );
        return;
      }

      await queryClient.invalidateQueries({ queryKey: ['farmer'] });
      notify('Harvest batch registered successfully.');
      router.replace({
        pathname: '/(farmer)/batches/[batchId]',
        params: { batchId: batch.batch_id },
      });
    },
    onError: (error) => setMessage(getApiErrorMessage(error)),
  });

  useEffect(() => {
    let active = true;
    void (async () => {
      const resolved = await getGrantedDeviceLocation();
      if (!active || !resolved) return;
      if (!form.getValues('latitude')) {
        form.setValue('latitude', resolved.latitude);
      }
      if (!form.getValues('longitude')) {
        form.setValue('longitude', resolved.longitude);
      }
      if (!form.getValues('collection_address') && resolved.address) {
        form.setValue('collection_address', resolved.address);
      }
      if (!form.getValues('village') && resolved.village) {
        form.setValue('village', resolved.village);
      }
      if (!form.getValues('district') && resolved.district) {
        form.setValue('district', resolved.district);
      }
      if (!form.getValues('state') && resolved.state) {
        form.setValue('state', resolved.state);
      }
    })();
    return () => {
      active = false;
    };
  }, [form]);

  const fillGpsCoordinates = async () => {
    setLocating(true);
    setMessage('');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        notify('Location permission denied.', 'error');
        return;
      }
      const resolved = await getGrantedDeviceLocation();
      if (!resolved) {
        const pos = await Location.getCurrentPositionAsync({});
        form.setValue('latitude', pos.coords.latitude.toFixed(6), {
          shouldValidate: true,
        });
        form.setValue('longitude', pos.coords.longitude.toFixed(6), {
          shouldValidate: true,
        });
      } else {
        form.setValue('latitude', resolved.latitude, { shouldValidate: true });
        form.setValue('longitude', resolved.longitude, { shouldValidate: true });
        if (!form.getValues('collection_address') && resolved.address) {
          form.setValue('collection_address', resolved.address, {
            shouldValidate: true,
          });
        }
        if (!form.getValues('village') && resolved.village) {
          form.setValue('village', resolved.village, { shouldValidate: true });
        }
        if (!form.getValues('district') && resolved.district) {
          form.setValue('district', resolved.district, { shouldValidate: true });
        }
        if (!form.getValues('state') && resolved.state) {
          form.setValue('state', resolved.state, { shouldValidate: true });
        }
      }
      notify('GPS location captured.');
    } catch (error) {
      notify(getApiErrorMessage(error), 'error');
    } finally {
      setLocating(false);
    }
  };

  const pickGalleryPhotos = async () => {
    const remaining = Math.max(0, 8 - photos.length);
    if (remaining === 0) {
      notify('Maximum 8 evidence photos allowed.', 'error');
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      notify('Media library permission is required.', 'error');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.85,
    });
    if (!result.canceled && result.assets.length > 0) {
      setPhotos((current) => [...current, ...result.assets].slice(0, 8));
    }
  };

  const takeFieldPhoto = async () => {
    if (photos.length >= 8) {
      notify('Maximum 8 evidence photos allowed.', 'error');
      return;
    }
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      notify('Camera permission is required.', 'error');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      setPhotos((current) => [...current, result.assets[0]].slice(0, 8));
    }
  };

  const submit = (values: BatchFormValues) => {
    setMessage('');
    if (photos.length > 8) {
      setMessage('A batch can have at most 8 evidence files.');
      return;
    }
    const numberOrNull = (val: string) => (val.trim() ? val.trim() : null);
    mutation.mutate({
      ...values,
      latitude: numberOrNull(values.latitude),
      longitude: numberOrNull(values.longitude),
    });
  };

  return (
    <ScreenLayout
      footer={
        <View style={styles.submitRow}>
          <Button
            onPress={() => router.back()}
            style={styles.cancelBtn}
            variant="secondary">
            Cancel
          </Button>
          <Button
            iconRight={<ArrowRight color={Palette.white} size={15} />}
            loading={mutation.isPending}
            onPress={() => void form.handleSubmit(submit)()}
            style={styles.submitBtn}>
            {mutation.isPending ? 'Registering…' : 'Register batch'}
          </Button>
        </View>
      }
      header={<DetailHeader title="Register Batch" />}>
      <PageHeader
        description="Record harvest details and attach field evidence for this batch."
        eyebrow="Harvest records"
        title="Register a new batch"
      />

      {message ? <ErrorState message={message} /> : null}

      <Card
        subtitle="Evidence photos upload automatically after the batch is created."
        title="Batch & origin details">
        <View style={styles.formStack}>
          <Controller
            control={form.control}
            name="herb_name"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                error={form.formState.errors.herb_name?.message}
                label="Herb name"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="e.g. Ashwagandha"
                required
                value={value}
              />
            )}
          />

          <Controller
            control={form.control}
            name="botanical_name"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                error={form.formState.errors.botanical_name?.message}
                label="Botanical name"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="e.g. Withania somnifera"
                required
                value={value}
              />
            )}
          />

          <Controller
            control={form.control}
            name="plant_part"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                label="Plant part"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="Root, leaf, flower…"
                value={value}
              />
            )}
          />

          <Controller
            control={form.control}
            name="cultivar"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                label="Cultivar / variety"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
            )}
          />

          <Controller
            control={form.control}
            name="quality_grade"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                label="Quality grade"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
            )}
          />

          <Controller
            control={form.control}
            name="source_type"
            render={({ field: { onChange, value } }) => (
              <SelectField
                label="Source type"
                onSelect={(val) =>
                  onChange(val as 'CULTIVATED' | 'WILD_COLLECTED')
                }
                options={[
                  { label: 'Cultivated', value: 'CULTIVATED' },
                  { label: 'Wild Collected', value: 'WILD_COLLECTED' },
                ]}
                required
                value={value}
              />
            )}
          />

          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <Controller
                control={form.control}
                name="quantity"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormField
                    error={form.formState.errors.quantity?.message}
                    keyboardType="decimal-pad"
                    label="Harvest quantity"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="100"
                    required
                    value={value}
                  />
                )}
              />
            </View>
            <View style={styles.halfField}>
              <Controller
                control={form.control}
                name="unit"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormField
                    error={form.formState.errors.unit?.message}
                    label="Unit"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="kg"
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
                name="collection_date"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormField
                    error={form.formState.errors.collection_date?.message}
                    hint="YYYY-MM-DD"
                    label="Harvest date"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="2026-11-28"
                    required
                    value={value}
                  />
                )}
              />
            </View>
            <View style={styles.halfField}>
              <Controller
                control={form.control}
                name="collection_time"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormField
                    error={form.formState.errors.collection_time?.message}
                    hint="HH:MM (24h)"
                    label="Harvest time"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="08:30"
                    required
                    value={value}
                  />
                )}
              />
            </View>
          </View>

          <Controller
            control={form.control}
            name="collection_address"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                error={form.formState.errors.collection_address?.message}
                label="Farm / collection address"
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
                name="village"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormField
                    error={form.formState.errors.village?.message}
                    label="Village"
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
                name="district"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormField
                    error={form.formState.errors.district?.message}
                    label="District"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    required
                    value={value}
                  />
                )}
              />
            </View>
          </View>

          <Controller
            control={form.control}
            name="state"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                error={form.formState.errors.state?.message}
                label="State"
                onBlur={onBlur}
                onChangeText={onChange}
                required
                value={value}
              />
            )}
          />

          <View style={styles.gpsHeader}>
            <Text style={styles.subLabel}>GPS Coordinates (optional)</Text>
            <Button
              iconLeft={<LocateFixed color={Palette.forest} size={14} />}
              loading={locating}
              onPress={() => void fillGpsCoordinates()}
              style={styles.gpsBtn}
              variant="secondary">
              Use current GPS
            </Button>
          </View>

          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <Controller
                control={form.control}
                name="latitude"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormField
                    keyboardType="numbers-and-punctuation"
                    label="Latitude"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="18.520430"
                    value={value}
                  />
                )}
              />
            </View>
            <View style={styles.halfField}>
              <Controller
                control={form.control}
                name="longitude"
                render={({ field: { onChange, onBlur, value } }) => (
                  <FormField
                    keyboardType="numbers-and-punctuation"
                    label="Longitude"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="73.856743"
                    value={value}
                  />
                )}
              />
            </View>
          </View>

          <Controller
            control={form.control}
            name="packaging_details"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                label="Packaging details"
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
            )}
          />

          <Controller
            control={form.control}
            name="description"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                label="Cultivation / field notes"
                multiline
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
            )}
          />

          <Controller
            control={form.control}
            name="drying_notes"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                label="Drying notes"
                multiline
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
            )}
          />

          <Controller
            control={form.control}
            name="gacp_attested"
            render={({ field: { onChange, value } }) => (
              <SwitchField
                description="Confirm compliance with Good Agricultural and Collection Practices."
                label="GACP practices attested"
                onValueChange={onChange}
                value={value}
              />
            )}
          />

          <Controller
            control={form.control}
            name="remarks"
            render={({ field: { onChange, onBlur, value } }) => (
              <FormField
                label="Additional remarks"
                multiline
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
            )}
          />

          <View style={styles.evidenceBox}>
            <Text style={styles.subLabel}>
              Field evidence photos ({photos.length}/8)
            </Text>
            <Text style={styles.hintText}>
              Optional. Photos upload securely after batch creation.
            </Text>
            <View style={styles.photoButtons}>
              <Button
                iconLeft={<UploadCloud color={Palette.ink} size={15} />}
                onPress={() => void pickGalleryPhotos()}
                style={styles.photoBtn}
                variant="secondary">
                Gallery
              </Button>
              <Button
                iconLeft={<Camera color={Palette.ink} size={15} />}
                onPress={() => void takeFieldPhoto()}
                style={styles.photoBtn}
                variant="secondary">
                Take photo
              </Button>
            </View>

            {photos.length > 0 ? (
              <View style={styles.thumbGrid}>
                {photos.map((asset, index) => (
                  <View key={`${asset.uri}-${index}`} style={styles.thumbWrap}>
                    <Image
                      contentFit="cover"
                      source={{ uri: asset.uri }}
                      style={styles.thumbImage}
                    />
                    <Pressable
                      accessibilityLabel="Remove photo"
                      onPress={() =>
                        setPhotos((curr) =>
                          curr.filter((_, itemIdx) => itemIdx !== index),
                        )
                      }
                      style={styles.removePhotoBtn}>
                      <X color={Palette.white} size={12} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
          </View>

          {mutation.isError ? (
            <ErrorState message={getApiErrorMessage(mutation.error)} />
          ) : null}
        </View>
      </Card>
    </ScreenLayout>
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
  gpsHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  gpsBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
  },
  subLabel: {
    color: Palette.inkSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  evidenceBox: {
    padding: 14,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#B6CBBD',
    backgroundColor: '#F8FBF8',
    gap: 8,
  },
  hintText: {
    color: Palette.muted,
    fontSize: 12,
  },
  photoButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  photoBtn: {
    flex: 1,
    minWidth: 0,
  },
  thumbGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  thumbWrap: {
    position: 'relative',
    width: 72,
    height: 72,
    borderRadius: Radii.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Palette.border,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(20, 52, 39, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 0.4,
    minWidth: 0,
  },
  submitBtn: {
    flex: 0.6,
    minWidth: 0,
  },
});
