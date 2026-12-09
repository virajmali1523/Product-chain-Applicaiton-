import { useEffect, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Card } from '@/components/ui/Card';
import { Palette, Radii } from '@/constants/theme';

export interface SplitGaugeRow {
  key: string;
  label: string;
  leftLabel: string;
  leftValue: number;
  leftColor: string;
  rightLabel: string;
  rightValue: number;
  rightColor: string;
}

function AnimatedSplitRow({ row }: { row: SplitGaugeRow }) {
  const total = Math.max(0, row.leftValue) + Math.max(0, row.rightValue);
  const leftRatio = total > 0 ? row.leftValue / total : 0.5;
  const leftPct = total > 0 ? Math.round(leftRatio * 100) : 0;
  const rightPct = total > 0 ? 100 - leftPct : 0;

  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    progress.value = withTiming(total > 0 ? leftRatio : 0, {
      duration: 500,
      easing: Easing.out(Easing.cubic),
    });
  }, [leftRatio, progress, total]);

  const leftStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progress.value * 1000) / 10}%`,
  }));

  return (
    <View style={styles.row}>
      <View style={styles.rowHeader}>
        <Text style={styles.rowTitle}>{row.label}</Text>
        <Text style={styles.totalText}>
          {total > 0 ? `${leftPct}% / ${rightPct}%` : 'No data'}
        </Text>
      </View>

      <View style={styles.pillBar}>
        {total > 0 ? (
          <>
            <Animated.View
              style={[
                styles.leftSegment,
                { backgroundColor: row.leftColor },
                leftStyle,
              ]}
            />
            <View
              style={[styles.rightSegment, { backgroundColor: row.rightColor }]}
            />
          </>
        ) : (
          <View style={styles.emptyTrack} />
        )}
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaItem}>
          <View style={[styles.dot, { backgroundColor: row.leftColor }]} />
          <Text style={styles.metaText}>
            {row.leftLabel}: <Text style={styles.metaCount}>{row.leftValue}</Text>
          </Text>
        </View>
        <View style={styles.metaItem}>
          <View style={[styles.dot, { backgroundColor: row.rightColor }]} />
          <Text style={styles.metaText}>
            {row.rightLabel}: <Text style={styles.metaCount}>{row.rightValue}</Text>
          </Text>
        </View>
      </View>
    </View>
  );
}

/**
 * Compact dual-segment comparison card (e.g., GACP compliance, Cultivated vs Wild,
 * Certificate coverage, Pass vs Fail measurements).
 */
export function SplitMetricCard({
  title,
  subtitle,
  actions,
  rows,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  rows: SplitGaugeRow[];
}) {
  return (
    <Card actions={actions} subtitle={subtitle} title={title}>
      <View style={styles.stack}>
        {rows.map((row) => (
          <AnimatedSplitRow key={row.key} row={row} />
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 14,
  },
  row: {
    gap: 6,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowTitle: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  totalText: {
    color: Palette.forestMid,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pillBar: {
    height: 10,
    borderRadius: Radii.full,
    backgroundColor: Palette.borderLight,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  leftSegment: {
    height: '100%',
  },
  rightSegment: {
    flex: 1,
    height: '100%',
  },
  emptyTrack: {
    flex: 1,
    backgroundColor: Palette.borderLight,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  metaText: {
    color: Palette.muted,
    fontSize: 11.5,
  },
  metaCount: {
    color: Palette.ink,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
