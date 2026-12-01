import { useLocalSearchParams } from 'expo-router';

import { BatchDetailView } from '@/components/BatchDetailView';

/** Shared read-only batch detail route for Collector & Factory portals. */
export default function SharedBatchDetailScreen() {
  const { batchId = '' } = useLocalSearchParams<{ batchId?: string }>();
  return (
    <BatchDetailView
      batchId={decodeURIComponent(batchId)}
      mode="readonly"
    />
  );
}
