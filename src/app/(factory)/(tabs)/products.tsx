import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import {
  ChevronRight,
  ClipboardCheck,
  Factory,
  Package,
  Plus,
  QrCode,
  UploadCloud,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import { factoryApi, getApiErrorMessage } from '@/api';
import type { NativeUploadFile, Product } from '@/api/types';
import { PortalHeader } from '@/components/PortalHeader';
import { ProductQrModal } from '@/components/ProductQrModal';
import { SearchBar } from '@/components/SearchBar';
import { useToast } from '@/components/ToastProvider';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  PageHeader,
  ProductsCatalogSkeleton,
  ScreenLayout,
  SelectField,
  StatCard,
  StatGrid,
  StatusBadge,
} from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';
import { useFocusRefetch } from '@/hooks/useFocusRefetch';
import { formatDate, formatQuantity } from '@/utils/format';
import { imageAssetToUpload } from '@/utils/media';

const productSchema = z.object({
  manufacturing_id: z.string().min(1, 'Select a completed manufacturing record.'),
  product_name: z.string().min(2, 'Enter the retail product name.'),
  description: z.string(),
  product_type: z.string().min(1, 'Enter a product type.'),
  manufacture_date: z.string().min(1, 'Enter the manufacturing date.'),
  expiry_date: z.string(),
  batch_number: z.string().min(1, 'Enter the retail batch number.'),
  total_quantity: z
    .string()
    .refine(
      (value) => Number(value) > 0,
      'Quantity must be greater than zero.',
    ),
});

type ProductFormValues = z.infer<typeof productSchema>;

function makeProductDefaults(): ProductFormValues {
  return {
    manufacturing_id: '',
    product_name: '',
    description: '',
    product_type: '',
    manufacture_date: new Date().toISOString().slice(0, 10),
    expiry_date: '',
    batch_number: '',
    total_quantity: '',
  };
}

export default function FactoryProductsScreen() {
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [productImage, setProductImage] = useState<
    { previewUri: string; upload: NativeUploadFile | File } | undefined
  >();
  const [message, setMessage] = useState('');

  const productQuery = useQuery({
    queryKey: ['factory', 'products'],
    queryFn: factoryApi.products,
  });
  const manufacturingQuery = useQuery({
    queryKey: ['factory', 'manufacturing'],
    queryFn: factoryApi.manufacturingRecords,
  });

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: makeProductDefaults(),
  });

  const watchedMfgId = useWatch({
    control: form.control,
    name: 'manufacturing_id',
  });

  const completedRecords = (manufacturingQuery.data?.results ?? []).filter(
    (record) => record.status === 'COMPLETED',
  );
  const selectedRecord = completedRecords.find(
    (record) => record.manufacturing_id === watchedMfgId,
  );

  const products = useMemo(() => {
    const term = search.toLowerCase();
    return (productQuery.data?.results ?? []).filter((product) =>
      `${product.product_name} ${product.batch_number} ${product.qr_reference}`
        .toLowerCase()
        .includes(term),
    );
  }, [productQuery.data?.results, search]);

  const create = useMutation({
    mutationFn: (values: ProductFormValues) => {
      if (!selectedRecord) {
        throw new Error('Select a completed manufacturing record.');
      }
      return factoryApi.createProduct({
        manufacturing_id: values.manufacturing_id,
        product_name: values.product_name,
        description: values.description,
        product_type: values.product_type,
        manufacture_date: values.manufacture_date,
        expiry_date: values.expiry_date,
        batch_number: values.batch_number,
        total_quantity: values.total_quantity,
        unit: selectedRecord.unit,
        product_image: productImage?.upload,
      });
    },
    onSuccess: async (product) => {
      await queryClient.invalidateQueries({ queryKey: ['factory', 'products'] });
      form.reset(makeProductDefaults());
      setProductImage(undefined);
      setShowCreate(false);
      setMessage('');
      setSelectedProduct(product);
      notify('Product created and QR code generated.');
    },
    onError: (error) => setMessage(getApiErrorMessage(error)),
  });

  const pickProductImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      notify('Media library permission is required.', 'error');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!res.canceled && res.assets[0]) {
      setProductImage({
        previewUri: res.assets[0].uri,
        upload: imageAssetToUpload(res.assets[0]),
      });
    }
  };

  const retryAll = () => {
    void productQuery.refetch();
    void manufacturingQuery.refetch();
  };

  useFocusRefetch(retryAll);

  const error = productQuery.error ?? manufacturingQuery.error;
  const allProducts = productQuery.data?.results ?? [];

  return (
    <ScreenLayout
      header={<PortalHeader portalTitle="Factory Portal" />}
      inTabs
      onRefresh={retryAll}
      refreshing={productQuery.isRefetching || manufacturingQuery.isRefetching}>
      <PageHeader
        actions={
          <Button
            fullWidth
            iconLeft={<Plus color={Palette.white} size={16} />}
            onPress={() => setShowCreate((curr) => !curr)}>
            {showCreate ? 'Close product form' : 'Create new product'}
          </Button>
        }
        description="Manage finished products, inspect details, and share verification QR codes."
        eyebrow="Finished catalog"
        title="Products & QR codes"
      />

      {productQuery.isLoading ||
      manufacturingQuery.isLoading ||
      productQuery.isFetching ||
      manufacturingQuery.isFetching ? (
        <ProductsCatalogSkeleton />
      ) : error ? (
        <ErrorState message={getApiErrorMessage(error)} onRetry={retryAll} />
      ) : (
        <>
          <StatGrid>
            <StatCard
              icon={<Package color={Palette.forest} size={15} />}
              label="Finished products"
              value={productQuery.data?.count ?? 0}
            />
            <StatCard
              icon={<QrCode color={Palette.forest} size={15} />}
              label="QR codes ready"
              value={allProducts.filter((p) => Boolean(p.qr_code_image)).length}
            />
            <StatCard
              icon={<Factory color={Palette.forest} size={15} />}
              label="Completed runs"
              value={completedRecords.length}
            />
            <StatCard
              icon={<ClipboardCheck color={Palette.forest} size={15} />}
              label="Batches linked"
              value={allProducts.reduce(
                (total, p) => total + p.source_batches.length,
                0,
              )}
            />
          </StatGrid>

          {showCreate ? (
            <Card
              subtitle="Product quantity must fit within the selected completed manufacturing output."
              title="Create product record">
              {message ? (
                <View style={styles.errorWrap}>
                  <ErrorState message={message} />
                </View>
              ) : null}

              {completedRecords.length === 0 ? (
                <EmptyState
                  message="Complete a manufacturing run before creating a finished product."
                  title="No completed manufacturing runs"
                />
              ) : (
                <View style={styles.formStack}>
                  <Controller
                    control={form.control}
                    name="manufacturing_id"
                    render={({ field: { onChange, value } }) => (
                      <SelectField
                        error={form.formState.errors.manufacturing_id?.message}
                        label="Completed manufacturing run"
                        onSelect={onChange}
                        options={completedRecords.map((r) => ({
                          label: `${r.product_name} · ${r.manufacturing_id}`,
                          subtitle: `Output: ${formatQuantity(r.output_quantity)} ${r.unit}`,
                          value: r.manufacturing_id,
                        }))}
                        placeholder="Select a completed run"
                        required
                        value={value}
                      />
                    )}
                  />

                  <Controller
                    control={form.control}
                    name="product_name"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <FormField
                        error={form.formState.errors.product_name?.message}
                        label="Retail product name"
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
                        name="product_type"
                        render={({ field: { onChange, onBlur, value } }) => (
                          <FormField
                            error={form.formState.errors.product_type?.message}
                            label="Product type"
                            onBlur={onBlur}
                            onChangeText={onChange}
                            placeholder="Powder, Extract…"
                            required
                            value={value}
                          />
                        )}
                      />
                    </View>
                    <View style={styles.halfField}>
                      <Controller
                        control={form.control}
                        name="batch_number"
                        render={({ field: { onChange, onBlur, value } }) => (
                          <FormField
                            error={form.formState.errors.batch_number?.message}
                            label="Retail batch no."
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
                    name="total_quantity"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <FormField
                        error={form.formState.errors.total_quantity?.message}
                        keyboardType="decimal-pad"
                        label={`Total quantity${selectedRecord ? ` (${selectedRecord.unit})` : ''}`}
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
                        name="manufacture_date"
                        render={({ field: { onChange, onBlur, value } }) => (
                          <FormField
                            error={
                              form.formState.errors.manufacture_date?.message
                            }
                            hint="YYYY-MM-DD"
                            label="Manufacture date"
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
                        name="expiry_date"
                        render={({ field: { onChange, onBlur, value } }) => (
                          <FormField
                            hint="YYYY-MM-DD"
                            label="Expiry date (opt.)"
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
                    name="description"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <FormField
                        label="Description"
                        multiline
                        onBlur={onBlur}
                        onChangeText={onChange}
                        value={value}
                      />
                    )}
                  />

                  <View style={styles.imageSection}>
                    <Text style={styles.imageLabel}>
                      Product image (optional)
                    </Text>
                    <Button
                      iconLeft={<UploadCloud color={Palette.ink} size={15} />}
                      onPress={() => void pickProductImage()}
                      variant="secondary">
                      {productImage ? 'Change image' : 'Choose product image'}
                    </Button>
                    {productImage ? (
                      <Image
                        contentFit="cover"
                        source={{ uri: productImage.previewUri }}
                        style={styles.previewImg}
                      />
                    ) : null}
                  </View>

                  {create.error ? (
                    <ErrorState message={getApiErrorMessage(create.error)} />
                  ) : null}

                  <View style={styles.formActions}>
                    <Button
                      onPress={() => setShowCreate(false)}
                      style={styles.cancelBtn}
                      variant="secondary">
                      Cancel
                    </Button>
                    <Button
                      iconRight={<QrCode color={Palette.white} size={15} />}
                      loading={create.isPending}
                      onPress={() =>
                        void form.handleSubmit((values) =>
                          create.mutate(values),
                        )()
                      }
                      style={styles.createBtn}>
                      {create.isPending ? 'Creating…' : 'Create & generate QR'}
                    </Button>
                  </View>
                </View>
              )}
            </Card>
          ) : null}

          <SearchBar
            onChangeText={setSearch}
            onSubmit={() => undefined}
            placeholder="Search product, batch, or code…"
            value={search}
          />

          <Card
            subtitle={`${productQuery.data?.count ?? 0} records · Tap a product for full details`}
            title="Product catalog">
            {products.length === 0 ? (
              <EmptyState
                message={
                  search
                    ? 'Try another search.'
                    : 'Create a product from a completed manufacturing run.'
                }
                title="No products found"
              />
            ) : (
              <View style={styles.list}>
                {products.map((product) => (
                  <Pressable
                    key={product.product_id}
                    onPress={() =>
                      router.push({
                        pathname: '/(factory)/products/[productId]',
                        params: { productId: product.product_id },
                      })
                    }
                    style={({ pressed }) => [
                      styles.productCard,
                      pressed && styles.pressed,
                    ]}>
                    <View style={styles.productTop}>
                      <View style={styles.productCopy}>
                        <Text style={styles.productName} numberOfLines={1}>
                          {product.product_name}
                        </Text>
                        <Text style={styles.productSub} numberOfLines={1}>
                          Batch {product.batch_number} ·{' '}
                          {product.manufacturing?.product_name ||
                            product.manufacturing_record}
                        </Text>
                      </View>
                      <StatusBadge value={product.status} />
                    </View>

                    <View style={styles.productMeta}>
                      <Text style={styles.metaText}>
                        {formatQuantity(product.total_quantity)} {product.unit}
                      </Text>
                      <Text style={styles.metaText}>
                        {formatDate(product.manufacture_date)}
                      </Text>
                      <View style={styles.qrRow}>
                        <StatusBadge
                          value={
                            product.qr_code_image ? 'VERIFIED' : 'Unavailable'
                          }
                        />
                        <ChevronRight color={Palette.forest} size={16} />
                      </View>
                    </View>

                    <Button
                      fullWidth
                      iconLeft={<QrCode color={Palette.ink} size={14} />}
                      onPress={() => setSelectedProduct(product)}
                      variant="secondary">
                      View QR & share
                    </Button>
                  </Pressable>
                ))}
              </View>
            )}
          </Card>
        </>
      )}

      {selectedProduct ? (
        <ProductQrModal
          onClose={() => setSelectedProduct(null)}
          onRegenerate={async () => {
            const refreshed = await factoryApi.regenerateQr(
              selectedProduct.product_id,
            );
            await queryClient.invalidateQueries({
              queryKey: ['factory', 'products'],
            });
            setSelectedProduct(refreshed);
            notify('Product QR code regenerated.');
          }}
          product={selectedProduct}
        />
      ) : null}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  errorWrap: {
    marginBottom: 12,
  },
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
  imageSection: {
    gap: 8,
  },
  imageLabel: {
    color: Palette.inkSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  previewImg: {
    width: 96,
    height: 96,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  formActions: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 0.38,
    minWidth: 0,
  },
  createBtn: {
    flex: 0.62,
    minWidth: 0,
  },
  list: {
    gap: 12,
  },
  productCard: {
    padding: 16,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.paper,
    gap: 10,
  },
  pressed: {
    backgroundColor: Palette.surfaceTint,
    transform: [{ scale: 0.99 }],
  },
  productTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  productCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  productName: {
    color: Palette.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  productSub: {
    color: Palette.muted,
    fontSize: 12,
  },
  productMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Palette.borderLight,
  },
  metaText: {
    color: Palette.muted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  qrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
