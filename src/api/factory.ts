import { api, appendUploadFile } from './client';
import type {
  ApiPage,
  DashboardCounts,
  HerbBatch,
  ManufacturingRecord,
  NativeUploadFile,
  Product,
  TransferEvent,
} from './types';

export interface CreateManufacturingInput {
  product_name: string;
  process_date: string;
  process_description: string;
  output_quantity: string;
  unit: string;
  remarks: string;
  facility_line: string;
  shift: string;
  standard_operating_procedure: string;
  solvent_method: string;
  target_yield_ratio: string;
  process_parameters: Record<string, unknown>;
  quality_control_lead: string;
  save_as_draft: boolean;
  input_batches: { batch_id: string; quantity_used: string }[];
}

export const factoryApi = {
  dashboard: async () =>
    (await api.get<DashboardCounts>('/api/factories/dashboard/')).data,

  availableBatches: async (params?: {
    search?: string;
    ordering?: string;
    page?: number;
  }) =>
    (
      await api.get<ApiPage<HerbBatch>>('/api/factories/available-batches/', {
        params,
      })
    ).data,

  pendingTransfers: async (params?: {
    search?: string;
    ordering?: string;
    page?: number;
  }) =>
    (
      await api.get<ApiPage<TransferEvent>>(
        '/api/collectors/transfer/pending/',
        { params },
      )
    ).data,

  receiveTransfer: async (event_id: string, remarks = '') =>
    (
      await api.post('/api/factories/receive-batch/', {
        event_id,
        remarks,
      })
    ).data,

  manufacturingRecords: async (params?: {
    search?: string;
    ordering?: string;
    page?: number;
  }) =>
    (
      await api.get<ApiPage<ManufacturingRecord>>(
        '/api/factories/manufacturing/list/',
        { params },
      )
    ).data,

  createManufacturing: async (input: CreateManufacturingInput) =>
    (
      await api.post<ManufacturingRecord>(
        '/api/factories/manufacturing/create/',
        input,
      )
    ).data,

  completeManufacturing: async (manufacturing_id: string) =>
    (
      await api.post<ManufacturingRecord>(
        '/api/factories/manufacturing/complete/',
        { manufacturing_id },
      )
    ).data,

  cancelManufacturing: async (manufacturing_id: string) =>
    (
      await api.post<ManufacturingRecord>(
        '/api/factories/manufacturing/cancel/',
        { manufacturing_id },
      )
    ).data,

  products: async (params?: {
    search?: string;
    ordering?: string;
    page?: number;
  }) => (await api.get<ApiPage<Product>>('/api/products/list/', { params })).data,

  createProduct: async (input: {
    manufacturing_id: string;
    product_name: string;
    description: string;
    product_type: string;
    manufacture_date: string;
    expiry_date: string;
    batch_number: string;
    total_quantity: string;
    unit: string;
    product_image?: NativeUploadFile | File | Blob;
  }) => {
    const body = new FormData();
    const { product_image, ...rest } = input;
    Object.entries(rest).forEach(([key, value]) => {
      if (value !== undefined && value !== '') {
        body.append(key, value);
      }
    });
    if (product_image) {
      appendUploadFile(body, 'product_image', product_image);
    }
    return (
      await api.post<Product>('/api/products/create/', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data;
  },

  regenerateQr: async (productId: string) =>
    (
      await api.post<Product>(
        `/api/products/qr/${encodeURIComponent(productId)}/`,
      )
    ).data,
};
