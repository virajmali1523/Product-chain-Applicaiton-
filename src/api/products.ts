import { api } from './client';
import { API_BASE_URL } from './config';
import type { ProductVerification } from './types';

export const productApi = {
  verify: async (qrReference: string) =>
    (
      await api.get<ProductVerification>(
        `/api/products/verify/${encodeURIComponent(qrReference)}/`,
      )
    ).data,

  assetUrl: (productId: string, asset: 'qr' | 'image') =>
    `${API_BASE_URL}/api/products/${encodeURIComponent(productId)}/assets/${asset}/`,
};
