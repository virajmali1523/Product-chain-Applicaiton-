import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { Card } from '@/components/ui/Card';
import { Palette, Radii } from '@/constants/theme';
import {
  formatCompactMetric,
  type ActivityColumnPoint,
} from './metrics';

export interface BreakdownBarItem {
  key: string;
  label: string;
  sublabel?: string;
  value: number;
  formattedValue: string;
  color?: string;
}

function AnimatedHorizontalBar({
  item,
  maxValue,
  index,
}: {
  item: BreakdownBarItem;
  maxValue: number;
  index: number;
}) {
  const progress = useSharedValue(0);
  const ratio = maxValue > 0 ? Math.max(0.04, Math.min(1, item.value / maxValue)) : 0;

  useEffect(() => {
    progress.value = 0;
    progress.value = withDelay(
      index * 60,
      withTiming(ratio, {
        duration: 500,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [index, progress, ratio]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progress.value * 1000) / 10}%`,
  }));

  return (
    <View style={styles.hRow}>
      <View style={styles.hHeader}>
        <View style={styles.hLabels}>
          <Text numberOfLines={1} style={styles.hTitle}>
            {item.label}
          </Text>
          {item.sublabel ? (
            <Text numberOfLines={1} style={styles.hSub}>
              {item.sublabel}
            </Text>
          ) : null}
        </View>
        <Text style={styles.hValue}>{item.formattedValue}</Text>
      </View>
      <View style={styles.hTrack}>
        <Animated.View
          style={[
            styles.hFill,
            { backgroundColor: item.color ?? Palette.forestMid },
            fillStyle,
          ]}
        />
      </View>
    </View>
  );
}

/**
 * Animated horizontal breakdown bar chart for volumes, herb mixes, or test types.
 */
export function HorizontalBreakdownCard({
  title,
  subtitle,
  actions,
  items,
  emptyTitle = 'No breakdown available yet',
  emptyHint = 'Distribution metrics will appear here once records are added.',
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  items: BreakdownBarItem[];
  emptyTitle?: string;
  emptyHint?: string;
}) {
  const maxValue = items.reduce(
    (max, item) => Math.max(max, item.value),
    0,
  );

  return (
    <Card actions={actions} subtitle={subtitle} title={title}>
      {items.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>{emptyTitle}</Text>
          <Text style={styles.emptyHint}>{emptyHint}</Text>
        </View>
      ) : (
        <View style={styles.hStack}>
          {items.map((item, idx) => (
            <AnimatedHorizontalBar
              index={idx}
              item={item}
              key={item.key}
              maxValue={maxValue}
            />
          ))}
        </View>
      )}
    </Card>
  );
}

function AnimatedColumn({
  point,
  maxValue,
  index,
  selected,
  primaryColor,
  secondaryColor,
  onPress,
}: {
  point: ActivityColumnPoint;
  maxValue: number;
  index: number;
  selected: boolean;
  primaryColor: string;
  secondaryColor: string;
  onPress: () => void;
}) {
  const primaryRatio =
    maxValue > 0 ? Math.max(0.08, Math.min(1, point.value / maxValue)) : 0;
  const secondaryRatio =
    point.secondaryValue !== undefined && maxValue > 0
      ? Math.max(0.08, Math.min(1, point.secondaryValue / maxValue))
      : 0;

  const h1 = useSharedValue(0);
  const h2 = useSharedValue(0);

  useEffect(() => {
    h1.value = 0;
    h1.value = withDelay(
      index * 65,
      withTiming(primaryRatio, {
        duration: 520,
        easing: Easing.out(Easing.cubic),
      }),
    );
    if (point.secondaryValue !== undefined) {
      h2.value = 0;
      h2.value = withDelay(
        index * 65 + 40,
        withTiming(secondaryRatio, {
          duration: 520,
          easing: Easing.out(Easing.cubic),
        }),
      );
    }
  }, [h1, h2, index, point.secondaryValue, primaryRatio, secondaryRatio]);

  const primaryBarStyle = useAnimatedStyle(() => ({
    height: `${Math.round(h1.value * 1000) / 10}%`,
  }));

  const secondaryBarStyle = useAnimatedStyle(() => ({
    height: `${Math.round(h2.value * 1000) / 10}%`,
  }));

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.colWrap,
        selected && styles.colWrapSelected,
        pressed && styles.colPressed,
      ]}>
      <Text numberOfLines={1} style={styles.colTopVal}>
        {formatCompactMetric(point.value)}
      </Text>
      <View style={styles.colStage}>
        {point.secondaryValue !== undefined ? (
          <Animated.View
            style={[
              styles.colBar,
              styles.colBarPair,
              { backgroundColor: secondaryColor },
              secondaryBarStyle,
            ]}
          />
        ) : null}
        <Animated.View
          style={[
            styles.colBar,
            point.secondaryValue !== undefined ? styles.colBarPair : null,
            { backgroundColor: primaryColor },
            primaryBarStyle,
          ]}
        />
      </View>
      <Text numberOfLines={1} style={[styles.colLabel, selected && styles.colLabelSelected]}>
        {point.label}
      </Text>
    </Pressable>
  );
}

/**
 * Vertical animated column graph card with interactive bar selection and optional dual-series comparison.
 */
export function VerticalColumnChartCard({
  title,
  subtitle,
  actions,
  points,
  primaryLabel,
  secondaryLabel,
  primaryColor = Palette.forest,
  secondaryColor = '#B7DFC7',
  emptyTitle = 'No trend data yet',
  emptyHint = 'Recent activity columns will populate automatically.',
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  points: ActivityColumnPoint[];
  primaryLabel?: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
  emptyTitle?: string;
  emptyHint?: string;
}) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const maxValue = points.reduce(
    (max, p) => Math.max(max, p.value, p.secondaryValue ?? 0),
    0,
  );
  const selectedPoint = selectedKey
    ? points.find((p) => p.key === selectedKey) ?? null
    : points[points.length - 1] ?? null;

  return (
    <Card actions={actions} subtitle={subtitle} title={title}>
      {points.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>{emptyTitle}</Text>
          <Text style={styles.emptyHint}>{emptyHint}</Text>
        </View>
      ) : (
        <View style={styles.vContainer}>
          {(primaryLabel || secondaryLabel) ? (
            <View style={styles.seriesLegend}>
              {secondaryLabel ? (
                <View style={styles.seriesItem}>
                  <View style={[styles.seriesDot, { backgroundColor: secondaryColor }]} />
                  <Text style={styles.seriesText}>{secondaryLabel}</Text>
                </View>
              ) : null}
              {primaryLabel ? (
                <View style={styles.seriesItem}>
                  <View style={[styles.seriesDot, { backgroundColor: primaryColor }]} />
                  <Text style={styles.seriesText}>{primaryLabel}</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          <View style={styles.chartArea}>
            <View pointerEvents="none" style={styles.gridLines}>
              <View style={styles.gridLine} />
              <View style={styles.gridLine} />
              <View style={styles.gridLine} />
            </View>
            <View style={styles.columnsRow}>
              {points.map((point, idx) => (
                <AnimatedColumn
                  index={idx}
                  key={point.key}
                  maxValue={maxValue}
                  onPress={() =>
                    setSelectedKey((prev) =>
                      prev === point.key ? null : point.key,
                    )
                  }
                  point={point}
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                  selected={selectedPoint?.key === point.key}
                />
              ))}
            </View>
          </View>

          {selectedPoint?.caption ? (
            <View style={styles.inspectPill}>
              <Text numberOfLines={2} style={styles.inspectText}>
                {selectedPoint.caption}
              </Text>
            </View>
          ) : null}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  hStack: {
    gap: 12,
  },
  hRow: {
    gap: 6,
  },
  hHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  hLabels: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  hTitle: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  hSub: {
    color: Palette.muted,
    fontSize: 11.5,
  },
  hValue: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  hTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.surfaceMuted,
    borderWidth: 1,
    borderColor: Palette.borderLight,
    overflow: 'hidden',
  },
  hFill: {
    height: '100%',
    borderRadius: 4,
  },
  vContainer: {
    gap: 12,
  },
  seriesLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  seriesItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  seriesDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  seriesText: {
    color: Palette.muted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  chartArea: {
    height: 156,
    position: 'relative',
    justifyContent: 'flex-end',
  },
  gridLines: {
    position: 'absolute',
    top: 22,
    bottom: 24,
    left: 0,
    right: 0,
    justifyContent: 'space-between',
  },
  gridLine: {
    height: 1,
    backgroundColor: Palette.borderLight,
  },
  columnsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
  },
  colWrap: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    alignItems: 'center',
    borderRadius: Radii.sm,
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  colWrapSelected: {
    backgroundColor: Palette.surfaceTint,
  },
  colPressed: {
    opacity: 0.85,
  },
  colTopVal: {
    color: Palette.inkSecondary,
    fontSize: 10.5,
    fontWeight: '700',
    height: 16,
    fontVariant: ['tabular-nums'],
  },
  colStage: {
    flex: 1,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 4,
    paddingBottom: 4,
  },
  colBar: {
    width: '56%',
    maxWidth: 26,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  colBarPair: {
    width: '38%',
    maxWidth: 16,
  },
  colLabel: {
    color: Palette.muted,
    fontSize: 10.5,
    fontWeight: '600',
    height: 16,
    textAlign: 'center',
  },
  colLabelSelected: {
    color: Palette.forest,
    fontWeight: '700',
  },
  inspectPill: {
    borderRadius: Radii.md,
    backgroundColor: Palette.surfaceTint,
    borderWidth: 1,
    borderColor: Palette.sageBorder,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  inspectText: {
    color: Palette.forest,
    fontSize: 12,
    fontWeight: '600',
  },
  emptyBox: {
    borderRadius: Radii.md,
    backgroundColor: Palette.surfaceMuted,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Palette.border,
    paddingHorizontal: 14,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 3,
  },
  emptyTitle: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  emptyHint: {
    color: Palette.muted,
    fontSize: 12,
    textAlign: 'center',
  },
});
