import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Palette, Radii } from '@/constants/theme';

export interface HeroMetricPill {
  label: string;
  value: string;
  hint?: string;
  onPress?: () => void;
}

export interface HeroAction {
  label: string;
  icon?: ReactNode;
  onPress: () => void;
  variant?: 'primary' | 'ghost';
}

export interface DashboardHeroBannerProps {
  badge: string;
  headline: string;
  summary: string;
  metrics: HeroMetricPill[];
  actions?: HeroAction[];
  rightIcon?: ReactNode;
  tone?: 'emerald' | 'alert';
  style?: StyleProp<ViewStyle>;
}

/**
 * Rich enterprise hero overview card rendered at the top of every portal dashboard.
 * Combines live status pulse, operational headline, 3 telemetry pills, and quick actions.
 */
export function DashboardHeroBanner({
  badge,
  headline,
  summary,
  metrics,
  actions,
  rightIcon,
  tone = 'emerald',
  style,
}: DashboardHeroBannerProps) {
  const entrance = useSharedValue(0);
  const pulse = useSharedValue(0.65);

  useEffect(() => {
    entrance.value = withTiming(1, {
      duration: 320,
      easing: Easing.out(Easing.cubic),
    });
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.55, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [entrance, pulse]);

  const cardMotion = useAnimatedStyle(() => ({
    opacity: entrance.value,
    transform: [{ translateY: interpolate(entrance.value, [0, 1], [10, 0]) }],
  }));

  const dotMotion = useAnimatedStyle(() => ({
    opacity: pulse.value,
    transform: [{ scale: interpolate(pulse.value, [0.55, 1], [0.9, 1.18]) }],
  }));

  return (
    <Animated.View style={[styles.outer, cardMotion, style]}>
      <LinearGradient
        colors={['#112F22', '#1B4332', '#245840']}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={styles.gradient}>
        <View pointerEvents="none" style={styles.orbTopRight} />
        <View pointerEvents="none" style={styles.orbBottomLeft} />

        <View style={styles.topRow}>
          <View style={styles.statusPill}>
            <Animated.View
              style={[
                styles.statusDot,
                tone === 'alert' ? styles.statusDotAlert : styles.statusDotEmerald,
                dotMotion,
              ]}
            />
            <Text style={styles.statusText}>{badge}</Text>
          </View>
          {rightIcon ? <View style={styles.iconFrame}>{rightIcon}</View> : null}
        </View>

        <View style={styles.copyBlock}>
          <Text style={styles.headline}>{headline}</Text>
          <Text style={styles.summary}>{summary}</Text>
        </View>

        {metrics.length > 0 ? (
          <View style={styles.metricsRow}>
            {metrics.map((pill) => {
              const content = (
                <>
                  <Text numberOfLines={1} style={styles.metricLabel}>
                    {pill.label}
                  </Text>
                  <Text numberOfLines={1} style={styles.metricValue}>
                    {pill.value}
                  </Text>
                  {pill.hint ? (
                    <Text numberOfLines={1} style={styles.metricHint}>
                      {pill.hint}
                    </Text>
                  ) : null}
                </>
              );

              if (pill.onPress) {
                return (
                  <Pressable
                    accessibilityRole="button"
                    key={pill.label}
                    onPress={pill.onPress}
                    style={({ pressed }) => [
                      styles.metricPill,
                      pressed && styles.pillPressed,
                    ]}>
                    {content}
                  </Pressable>
                );
              }

              return (
                <View key={pill.label} style={styles.metricPill}>
                  {content}
                </View>
              );
            })}
          </View>
        ) : null}

        {actions && actions.length > 0 ? (
          <View style={styles.actionsRow}>
            {actions.map((action) => {
              const isPrimary = action.variant !== 'ghost';
              return (
                <Pressable
                  accessibilityRole="button"
                  key={action.label}
                  onPress={action.onPress}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    isPrimary ? styles.actionPrimary : styles.actionGhost,
                    pressed && styles.pillPressed,
                  ]}>
                  {action.icon}
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.actionText,
                      isPrimary
                        ? styles.actionPrimaryText
                        : styles.actionGhostText,
                    ]}>
                    {action.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderRadius: Radii.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#295F46',
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: Palette.forestDark,
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.16,
          shadowRadius: 20,
        }
      : { elevation: 3 }),
  },
  gradient: {
    padding: 18,
    gap: 14,
    position: 'relative',
  },
  orbTopRight: {
    position: 'absolute',
    top: -42,
    right: -34,
    width: 148,
    height: 148,
    borderRadius: 74,
    backgroundColor: 'rgba(82, 183, 136, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  orbBottomLeft: {
    position: 'absolute',
    bottom: -48,
    left: -38,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.full,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusDotEmerald: {
    backgroundColor: '#6EE7B7',
  },
  statusDotAlert: {
    backgroundColor: '#FBBF24',
  },
  statusText: {
    color: '#ECFDF5',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  iconFrame: {
    width: 34,
    height: 34,
    borderRadius: Radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyBlock: {
    gap: 4,
  },
  headline: {
    color: Palette.white,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  summary: {
    color: 'rgba(236, 253, 245, 0.82)',
    fontSize: 13,
    lineHeight: 18,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metricPill: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    borderRadius: Radii.md,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    gap: 2,
  },
  pillPressed: {
    opacity: 0.84,
    transform: [{ scale: 0.98 }],
  },
  metricLabel: {
    color: 'rgba(236, 253, 245, 0.72)',
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  metricValue: {
    color: Palette.white,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  metricHint: {
    color: '#A7F3D0',
    fontSize: 10,
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  actionBtn: {
    flexGrow: 1,
    minHeight: 40,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  actionPrimary: {
    backgroundColor: Palette.white,
  },
  actionGhost: {
    backgroundColor: 'rgba(255, 255, 255, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  actionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  actionPrimaryText: {
    color: Palette.forest,
  },
  actionGhostText: {
    color: Palette.white,
  },
});
