import { useLocalSearchParams } from 'expo-router';

import { BatchDetailView } from '@/components/BatchDetailView';

export default function FarmerBatchDetailScreen() {
  const { batchId = '' } = useLocalSearchParams<{ batchId?: string }>();
  return (
    <BatchDetailView
      batchId={decodeURIComponent(batchId)}
      mode="farmer"
    />
  );
}
