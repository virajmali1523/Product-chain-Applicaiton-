import { ArrowRight, MapPin } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { TransferEvent } from '@/api/types';
import { Button, StatusBadge } from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';
import { formatDate, formatQuantity } from '@/utils/format';

/** Enterprise mobile card displaying a custody transfer event. */
export function TransferCard({
  event,
  actionLabel,
  onAction,
  actionLoading,
  onPressBatch,
}: {
  event: TransferEvent;
  actionLabel?: string;
  onAction?: () => void;
  actionLoading?: boolean;
  onPressBatch?: () => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Pressable
          disabled={!onPressBatch}
          onPress={onPressBatch}
          style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {event.herb_name}
          </Text>
          <Text
            style={[styles.sub, onPressBatch && styles.batchLink]}
            numberOfLines={1}>
            {event.batch_identifier} · {formatQuantity(event.quantity)}{' '}
            {event.unit}
          </Text>
        </Pressable>
        <StatusBadge value={event.status} />
      </View>

      <Text style={styles.partiesText}>
        {event.from_party_name} → {event.to_party_name}
      </Text>

      <View style={styles.metaRow}>
        <View style={styles.locWrap}>
          <MapPin color={Palette.muted} size={13} />
          <Text style={styles.metaText} numberOfLines={1}>
            {event.transfer_location || 'Location not recorded'}
          </Text>
        </View>
        <Text style={[styles.metaText, styles.tabular]}>
          {formatDate(event.transfer_date)}
        </Text>
      </View>

      {onAction && actionLabel ? (
        <Button
          fullWidth
          iconRight={<ArrowRight color={Palette.ink} size={14} />}
          loading={actionLoading}
          onPress={onAction}
          variant="secondary">
          {actionLabel}
        </Button>
      ) : null}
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
    fontVariant: ['tabular-nums'],
  },
  batchLink: {
    color: Palette.forest,
    textDecorationLine: 'underline',
  },
  partiesText: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Palette.borderLight,
  },
  locWrap: {
    flex: 1,
    minWidth: 120,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    color: Palette.muted,
    fontSize: 12,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
