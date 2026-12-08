import { api, appendUploadFile } from './client';
import type {
  ApiPage,
  DashboardCounts,
  FieldEvidence,
  HerbBatch,
  NativeUploadFile,
} from './types';

export type BatchInput = Pick<
  HerbBatch,
  | 'herb_name'
  | 'botanical_name'
  | 'plant_part'
  | 'cultivar'
  | 'quality_grade'
  | 'description'
  | 'packaging_details'
  | 'drying_notes'
  | 'gacp_attested'
  | 'quantity'
  | 'unit'
  | 'source_type'
  | 'collection_date'
  | 'collection_time'
  | 'latitude'
  | 'longitude'
  | 'collection_address'
  | 'village'
  | 'district'
  | 'state'
  | 'remarks'
>;

export interface FarmerProfile {
  farmer_id: string;
  farmer_name: string;
  phone_number: string;
  address: string;
  village: string;
  district: string;
  state: string;
  pincode: string;
  land_area: string | null;
  land_record_reference: string;
  verification_status: string;
}

export interface BatchHistoryEvent {
  event_type:
    | 'BATCH_REGISTERED'
    | 'TRANSFER'
    | 'LAB_TEST'
    | 'MANUFACTURING'
    | 'PRODUCT'
    | string;
  event_id?: string;
  status?: string;
  occurred_at?: string;
  created_at?: string;
  batch_identifier?: string;
  herb_name?: string;
  botanical_name?: string;
  quantity?: string;
  unit?: string;
  farmer_name?: string;
  village?: string;
  district?: string;
  state?: string;
  collection_date?: string;
  collection_time?: string;
  cultivation_method?: string;
  harvest_notes?: string;
  from_party_name?: string;
  from_role?: string;
  to_party_name?: string;
  to_role?: string;
  transfer_location?: string;
  transfer_date?: string;
  remarks?: string;
  test_id?: string;
  lab_name?: string;
  laboratory?: string;
  test_type?: string;
  test_date?: string;
  test_result?: string;
  result_summary?: string;
  measurements?: import('./types').LabMeasurement[];
  record_id?: string;
  factory_name?: string;
  product_name?: string;
  process_type?: string;
  facility_line?: string;
  standard_operating_procedure?: string;
  solvent_method?: string;
  output_quantity?: string;
  manufacturing_date?: string;
  notes?: string;
  product_id?: string;
  batch_number?: string;
  total_quantity?: string;
  manufacture_date?: string;
  expiry_date?: string;
  qr_reference?: string;
  verification_url?: string | null;
  [key: string]: unknown;
}

export interface BatchHistory {
  batch: HerbBatch;
  history: BatchHistoryEvent[];
}

export const farmerApi = {
  dashboard: async () =>
    (await api.get<DashboardCounts>('/api/farmers/dashboard/')).data,

  batches: async (params?: {
    search?: string;
    status?: string;
    ordering?: string;
    page?: number;
  }) =>
    (await api.get<ApiPage<HerbBatch>>('/api/farmers/batches/', { params })).data,

  batch: async (batchId: string) =>
    (
      await api.get<HerbBatch>(
        `/api/farmers/batches/detail/${encodeURIComponent(batchId)}/`,
      )
    ).data,

  createBatch: async (input: BatchInput) =>
    (await api.post<HerbBatch>('/api/farmers/batches/register/', input)).data,

  updateBatch: async (batchId: string, input: Partial<BatchInput>) =>
    (
      await api.patch<HerbBatch>(
        `/api/farmers/batches/detail/${encodeURIComponent(batchId)}/`,
        input,
      )
    ).data,

  history: async (batchId: string) =>
    (
      await api.get<BatchHistory>(
        `/api/farmers/batches/history/${encodeURIComponent(batchId)}/`,
      )
    ).data,

  evidence: async (batchId: string) =>
    (
      await api.get<FieldEvidence[]>(
        `/api/farmers/batches/detail/${encodeURIComponent(batchId)}/evidence/`,
      )
    ).data,

  uploadEvidence: async (
    batchId: string,
    file: NativeUploadFile | File | Blob,
    kind: 'PHOTO' | 'DOCUMENT',
    label: string,
  ) => {
    const body = new FormData();
    appendUploadFile(body, 'file', file);
    body.append('kind', kind);
    body.append('label', label);
    return (
      await api.post<FieldEvidence>(
        `/api/farmers/batches/detail/${encodeURIComponent(batchId)}/evidence/`,
        body,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      )
    ).data;
  },

  profile: async () =>
    (await api.get<FarmerProfile>('/api/farmers/profile/')).data,

  updateProfile: async (input: Partial<FarmerProfile>) =>
    (await api.patch<FarmerProfile>('/api/farmers/profile/', input)).data,
};
