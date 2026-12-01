import { ChevronRight, MapPin } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { HerbBatch } from '@/api/types';
import { StatusBadge } from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';
import { formatDate, formatQuantity } from '@/utils/format';

/** Enterprise mobile card displaying a HerbBatch record. */
export function BatchCard({
  batch,
  onPress,
}: {
  batch: HerbBatch;
  onPress?: () => void;
}) {
  const origin =
    [batch.village, batch.district, batch.state].filter(Boolean).join(', ') ||
    'Origin not recorded';

  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && onPress && styles.pressed]}>
      <View style={styles.topRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {batch.herb_name}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {batch.batch_id} · {batch.botanical_name}
          </Text>
        </View>
        <StatusBadge value={batch.status} />
      </View>

      <View style={styles.metaRow}>
        <View style={styles.originRow}>
          <MapPin color={Palette.muted} size={13} />
          <Text style={styles.metaText} numberOfLines={1}>
            {origin}
          </Text>
        </View>
      </View>

      <View style={styles.bottomRow}>
        <Text style={styles.qtyText}>
          {formatQuantity(batch.available_quantity)} {batch.unit}
        </Text>
        <View style={styles.dateRow}>
          <Text style={styles.dateText}>{formatDate(batch.collection_date)}</Text>
          {onPress ? <ChevronRight color={Palette.forest} size={16} /> : null}
        </View>
      </View>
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
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  originRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    flex: 1,
    minWidth: 0,
    color: Palette.muted,
    fontSize: 12,
  },
  bottomRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Palette.borderLight,
  },
  qtyText: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateText: {
    color: Palette.muted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
});
