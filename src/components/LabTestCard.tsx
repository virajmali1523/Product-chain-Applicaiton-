import { ArrowRight, FileCheck2 } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import type { LabTest } from '@/api/types';
import { Button, StatusBadge } from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';
import { formatDate } from '@/utils/format';

/** Mobile card displaying an assigned or completed laboratory test request. */
export function LabTestCard({
  test,
  onOpen,
}: {
  test: LabTest;
  onOpen: () => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {test.herb_name || `Batch ${test.batch}`}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {test.batch_id || test.test_id} · {test.test_type}
          </Text>
        </View>
        <StatusBadge value={test.status} />
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.metaText}>
          Requested {formatDate(test.test_date)}
        </Text>
        {test.certificate_available ? (
          <View style={styles.certBadge}>
            <FileCheck2 color={Palette.greenText} size={12} />
            <Text style={styles.certText}>Certificate</Text>
          </View>
        ) : null}
      </View>

      <Button
        fullWidth
        iconRight={<ArrowRight color={Palette.ink} size={14} />}
        onPress={onOpen}
        variant="secondary">
        Process test
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.paper,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radii.lg,
    padding: 16,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    color: Palette.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  sub: {
    color: Palette.muted,
    fontSize: 12,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaText: {
    color: Palette.muted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  certBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.greenBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  certText: {
    color: Palette.greenText,
    fontSize: 11,
    fontWeight: '700',
  },
});
