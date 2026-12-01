import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ManufacturingRecord } from '@/api/types';
import { Button, StatusBadge } from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';
import { formatDate, formatQuantity } from '@/utils/format';

/** Mobile card displaying a Factory manufacturing run with detail navigation & draft lifecycle actions. */
export function ManufacturingCard({
  record,
  onPress,
  onAction,
  workingId,
}: {
  record: ManufacturingRecord;
  onPress?: () => void;
  onAction?: (record: ManufacturingRecord, complete: boolean) => void;
  workingId?: string;
}) {
  const isBusy = workingId === record.manufacturing_id;

  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && onPress && styles.pressed]}>
      <View style={styles.topRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {record.product_name}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {record.manufacturing_id} · {formatDate(record.process_date)}
          </Text>
        </View>
        <StatusBadge value={record.status} />
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.metaText}>
          Inputs: {record.input_batches.length} batch
          {record.input_batches.length === 1 ? '' : 'es'}
        </Text>
        <View style={styles.rightMeta}>
          <Text style={styles.outputText}>
            Output: {formatQuantity(record.output_quantity)} {record.unit}
          </Text>
          {onPress ? <ChevronRight color={Palette.forest} size={16} /> : null}
        </View>
      </View>

      {record.input_batches.length > 0 ? (
        <Text style={styles.batchIds} numberOfLines={2}>
          {record.input_batches.map((b) => b.batch_id).join(', ')}
        </Text>
      ) : null}

      {onAction && record.status === 'PLANNED' ? (
        <View style={styles.actionRow}>
          <Button
            disabled={isBusy}
            onPress={() => onAction(record, false)}
            style={styles.cancelBtn}
            variant="danger">
            Cancel draft
          </Button>
          <Button
            loading={isBusy}
            onPress={() => onAction(record, true)}
            style={styles.completeBtn}>
            Complete run
          </Button>
        </View>
      ) : null}
    </Pressable>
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
  pressed: {
    backgroundColor: Palette.surfaceTint,
    transform: [{ scale: 0.99 }],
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
    fontVariant: ['tabular-nums'],
  },
  metaRow: {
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
    flexShrink: 1,
  },
  rightMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  outputText: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  batchIds: {
    color: Palette.mutedLight,
    fontSize: 11,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  cancelBtn: {
    flex: 0.44,
    minWidth: 0,
  },
  completeBtn: {
    flex: 0.56,
    minWidth: 0,
  },
});
