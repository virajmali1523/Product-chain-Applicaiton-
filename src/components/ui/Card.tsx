import { useEffect, type ReactNode } from 'react';
import {
  Platform,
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
  withTiming,
} from 'react-native-reanimated';

import { Palette, Radii } from '@/constants/theme';

export interface CardProps {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  noPadding?: boolean;
  glass?: boolean;
  animated?: boolean;
}

/** Elevated surface card with 16px radius and optional frosted glass tint. */
export function Card({
  title,
  subtitle,
  actions,
  children,
  style,
  contentStyle,
  noPadding = false,
  glass = false,
  animated = true,
}: CardProps) {
  const entrance = useSharedValue(animated ? 0 : 1);

  useEffect(() => {
    if (animated) {
      entrance.value = withTiming(1, {
        duration: 240,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [animated, entrance]);

  const motionStyle = useAnimatedStyle(() => ({
    opacity: entrance.value,
    transform: [{ translateY: interpolate(entrance.value, [0, 1], [6, 0]) }],
  }));

  return (
    <Animated.View
      style={[
        styles.card,
        glass && styles.glassCard,
        animated && motionStyle,
        style,
      ]}>
      {(title || actions) && (
        <View style={styles.header}>
          <View style={styles.headerText}>
            {title ? <Text style={styles.title}>{title}</Text> : null}
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {actions ? <View style={styles.actions}>{actions}</View> : null}
        </View>
      )}
      <View style={[!noPadding && styles.body, contentStyle]}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.paper,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: Palette.forest,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.05,
          shadowRadius: 16,
        }
      : null),
  },
  glassCard: {
    backgroundColor: Palette.paper,
    borderColor: Palette.sageBorder,
  },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderLight,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  title: {
    color: Palette.forest,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  subtitle: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  body: {
    padding: 16,
  },
});
