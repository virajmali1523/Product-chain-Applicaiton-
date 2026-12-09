import { useEffect, useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G } from 'react-native-svg';

import { Card } from '@/components/ui/Card';
import { Palette, Radii } from '@/constants/theme';

export interface DonutSegment {
  key: string;
  label: string;
  value: number;
  color: string;
  caption?: string;
}

export interface DonutChartCardProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  segments: DonutSegment[];
  centerValue: string | number;
  centerLabel: string;
  emptyLabel?: string;
}

function AnimatedLegendRow({
  segment,
  total,
  pct,
  selected,
  index,
  onPress,
}: {
  segment: DonutSegment;
  total: number;
  pct: number;
  selected: boolean;
  index: number;
  onPress: () => void;
}) {
  const fillProgress = useSharedValue(0);
  const ratio = total > 0 ? Math.max(0, Math.min(1, segment.value / total)) : 0;

  useEffect(() => {
    fillProgress.value = 0;
    fillProgress.value = withDelay(
      index * 55,
      withTiming(ratio, {
        duration: 520,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [fillProgress, index, ratio]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${Math.round(fillProgress.value * 1000) / 10}%`,
  }));

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.legendRow,
        selected && styles.legendRowSelected,
        pressed && styles.legendRowPressed,
      ]}>
      <View style={styles.legendTop}>
        <View style={styles.legendLeft}>
          <View style={[styles.dot, { backgroundColor: segment.color }]} />
          <Text numberOfLines={1} style={styles.legendLabel}>
            {segment.label}
          </Text>
        </View>
        <View style={styles.legendNumbers}>
          <Text style={styles.legendValue}>{segment.value}</Text>
          <View style={styles.pctBadge}>
            <Text style={styles.pctText}>{pct}%</Text>
          </View>
        </View>
      </View>
      <View style={styles.track}>
        <Animated.View
          style={[
            styles.trackFill,
            { backgroundColor: segment.color },
            barStyle,
          ]}
        />
      </View>
    </Pressable>
  );
}

/**
 * Interactive SVG Donut Chart card with tappable segments, center telemetry readout,
 * and animated proportional legend bars.
 */
export function DonutChartCard({
  title,
  subtitle,
  actions,
  segments,
  centerValue,
  centerLabel,
  emptyLabel = 'No activity yet',
}: DonutChartCardProps) {
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const ringEntrance = useSharedValue(0);

  const nonZeroSegments = segments.filter((seg) => seg.value > 0);
  const total = segments.reduce((sum, seg) => sum + Math.max(0, seg.value), 0);

  useEffect(() => {
    ringEntrance.value = 0;
    ringEntrance.value = withTiming(1, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  }, [ringEntrance, total]);

  const ringMotionStyle = useAnimatedStyle(() => ({
    opacity: ringEntrance.value,
    transform: [{ scale: interpolate(ringEntrance.value, [0, 1], [0.92, 1]) }],
  }));

  const selectedSegment = selectedKey
    ? segments.find((seg) => seg.key === selectedKey) ?? null
    : null;

  const size = isCompact ? 138 : 154;
  const strokeWidth = isCompact ? 17 : 19;
  const radius = (size - strokeWidth - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const cx = size / 2;
  const cy = size / 2;

  const arcs = nonZeroSegments.reduce<
    {
      seg: DonutSegment;
      arcLength: number;
      dashOffset: number;
      pct: number;
      nextOffset: number;
    }[]
  >((acc, seg) => {
    const prevOffset = acc.length > 0 ? acc[acc.length - 1].nextOffset : 0;
    const fraction = total > 0 ? seg.value / total : 0;
    const rawLength = fraction * circumference;
    const gap = nonZeroSegments.length > 1 ? Math.min(3.5, rawLength * 0.22) : 0;
    const arcLength = Math.max(2, rawLength - gap);
    acc.push({
      seg,
      arcLength,
      dashOffset: -prevOffset,
      pct: total > 0 ? Math.round(fraction * 100) : 0,
      nextOffset: prevOffset + rawLength,
    });
    return acc;
  }, []);

  const displayCenterValue = selectedSegment
    ? selectedSegment.value
    : centerValue;
  const displayCenterLabel = selectedSegment
    ? selectedSegment.label
    : total === 0
      ? emptyLabel
      : centerLabel;
  const displayCenterSub =
    selectedSegment && total > 0
      ? `${Math.round((selectedSegment.value / total) * 100)}% of total`
      : null;

  return (
    <Card actions={actions} subtitle={subtitle} title={title}>
      <View style={[styles.body, isCompact && styles.bodyStacked]}>
        <Animated.View style={[styles.chartBox, { width: size, height: size }, ringMotionStyle]}>
          <Svg height={size} viewBox={`0 0 ${size} ${size}`} width={size}>
            <G rotation={-90} origin={`${cx}, ${cy}`}>
              <Circle
                cx={cx}
                cy={cy}
                fill="none"
                r={radius}
                stroke={Palette.borderLight}
                strokeDasharray={total === 0 ? '6 5' : undefined}
                strokeWidth={strokeWidth}
              />
              {arcs.map(({ seg, arcLength, dashOffset }) => {
                const isSelected = selectedKey === seg.key;
                const dimmed = selectedKey !== null && !isSelected;
                return (
                  <Circle
                    cx={cx}
                    cy={cy}
                    fill="none"
                    key={seg.key}
                    onPress={() =>
                      setSelectedKey((prev) =>
                        prev === seg.key ? null : seg.key,
                      )
                    }
                    opacity={dimmed ? 0.38 : 1}
                    r={radius}
                    stroke={seg.color}
                    strokeDasharray={`${arcLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    strokeLinecap={nonZeroSegments.length === 1 ? 'round' : 'butt'}
                    strokeWidth={isSelected ? strokeWidth + 4 : strokeWidth}
                  />
                );
              })}
            </G>
          </Svg>

          <Pressable
            accessibilityRole="button"
            onPress={() => setSelectedKey(null)}
            style={styles.centerOverlay}>
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={styles.centerValue}>
              {displayCenterValue}
            </Text>
            <Text numberOfLines={2} style={styles.centerLabel}>
              {displayCenterLabel}
            </Text>
            {displayCenterSub ? (
              <Text numberOfLines={1} style={styles.centerSub}>
                {displayCenterSub}
              </Text>
            ) : null}
          </Pressable>
        </Animated.View>

        <View style={styles.legendCol}>
          {segments.map((seg, idx) => {
            const pct =
              total > 0 ? Math.round((Math.max(0, seg.value) / total) * 100) : 0;
            return (
              <AnimatedLegendRow
                index={idx}
                key={seg.key}
                onPress={() =>
                  setSelectedKey((prev) => (prev === seg.key ? null : seg.key))
                }
                pct={pct}
                segment={seg}
                selected={selectedKey === seg.key}
                total={total}
              />
            );
          })}
          {selectedSegment?.caption ? (
            <Text style={styles.captionNote}>{selectedSegment.caption}</Text>
          ) : (
            <Text style={styles.tapHint}>
              Tap any ring slice or row to inspect share
            </Text>
          )}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  bodyStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  chartBox: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centerOverlay: {
    position: 'absolute',
    width: '62%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  centerValue: {
    color: Palette.forest,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  centerLabel: {
    color: Palette.muted,
    fontSize: 10.5,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 13,
    marginTop: 1,
  },
  centerSub: {
    color: Palette.forestMid,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  legendCol: {
    flex: 1,
    minWidth: 0,
    gap: 8,
  },
  legendRow: {
    borderRadius: Radii.md,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: Palette.surfaceMuted,
    borderWidth: 1,
    borderColor: Palette.borderLight,
    gap: 5,
  },
  legendRowSelected: {
    backgroundColor: Palette.sageSoft,
    borderColor: Palette.sage,
  },
  legendRowPressed: {
    opacity: 0.85,
  },
  legendTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  legendLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    flexShrink: 0,
  },
  legendLabel: {
    flex: 1,
    color: Palette.ink,
    fontSize: 12.5,
    fontWeight: '600',
  },
  legendNumbers: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  legendValue: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pctBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: Radii.full,
    backgroundColor: Palette.paper,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  pctText: {
    color: Palette.muted,
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.borderLight,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 2,
  },
  tapHint: {
    color: Palette.mutedLight,
    fontSize: 11,
    paddingLeft: 2,
  },
  captionNote: {
    color: Palette.forestMid,
    fontSize: 11.5,
    fontWeight: '600',
    paddingLeft: 2,
  },
});
