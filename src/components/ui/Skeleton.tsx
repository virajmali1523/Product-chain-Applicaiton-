import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Palette, Radii } from '@/constants/theme';

export function SkeletonBox({
  width = '100%',
  height = 16,
  borderRadius = Radii.sm,
  style,
}: {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.9, { duration: 750 }),
        withTiming(0.45, { duration: 750 }),
      ),
      -1,
      false,
    );
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.box,
        { width, height, borderRadius },
        animatedStyle,
        style,
      ]}
    />
  );
}

/** Skeleton card matching BatchCard / TransferCard proportions. */
export function SkeletonCard() {
  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={styles.col}>
          <SkeletonBox height={16} width="58%" />
          <SkeletonBox height={12} width="42%" />
        </View>
        <SkeletonBox borderRadius={Radii.full} height={24} width={76} />
      </View>
      <SkeletonBox height={12} width="72%" />
      <View style={[styles.rowBetween, styles.dividerTop]}>
        <SkeletonBox height={14} width="28%" />
        <SkeletonBox height={12} width="24%" />
      </View>
    </View>
  );
}

/** Skeleton layout for role dashboards (2x2 KPI tiles + list cards). */
export function DashboardSkeleton() {
  return (
    <View style={styles.stack}>
      <View style={styles.statGrid}>
        {[
          [0, 1],
          [2, 3],
        ].map((pair, rowIdx) => (
          <View key={rowIdx} style={styles.statRow}>
            {pair.map((item) => (
              <View key={item} style={styles.statCard}>
                <View style={styles.rowBetween}>
                  <SkeletonBox height={12} width="58%" />
                  <SkeletonBox borderRadius={8} height={28} width={28} />
                </View>
                <SkeletonBox height={22} width="38%" />
              </View>
            ))}
          </View>
        ))}
      </View>
      <SkeletonCard />
      <SkeletonCard />
    </View>
  );
}

/** Skeleton layout for searchable lists. */
export function ListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <View style={styles.stack}>
      {Array.from({ length: count }).map((_, idx) => (
        <SkeletonCard key={idx} />
      ))}
    </View>
  );
}

/** Skeleton layout for detail screens. */
export function DetailSkeleton() {
  return (
    <View style={styles.stack}>
      <View style={styles.card}>
        <SkeletonBox height={18} width="46%" />
        <SkeletonBox height={12} width="70%" />
        <View style={styles.kvGap}>
          <SkeletonBox height={14} width="100%" />
          <SkeletonBox height={14} width="100%" />
          <SkeletonBox height={14} width="85%" />
        </View>
      </View>
      <SkeletonCard />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: '#E4EBE6',
  },
  stack: {
    gap: 16,
  },
  statGrid: {
    gap: 10,
  },
  statRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 86,
    backgroundColor: Palette.paper,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
  },
  card: {
    backgroundColor: Palette.paper,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 16,
    gap: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  col: {
    flex: 1,
    gap: 6,
  },
  dividerTop: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Palette.borderLight,
  },
  kvGap: {
    gap: 12,
    marginTop: 8,
  },
});
