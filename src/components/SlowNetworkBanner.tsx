import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { subscribeSlowNetwork } from '@/api';
import { useBottomMenuHeight } from '@/components/ToastProvider';
import { Palette, Radii, Spacing } from '@/constants/theme';

/**
 * Non-intrusive bottom pill shown above the bottom menu when requests take
 * longer than 5 seconds (e.g., while Render wakes a sleeping backend container).
 */
export function SlowNetworkBanner() {
  const [visible, setVisible] = useState(false);
  const insets = useSafeAreaInsets();
  const bottomMenuHeight = useBottomMenuHeight();

  useEffect(() => {
    return subscribeSlowNetwork(setVisible);
  }, []);

  if (!visible) return null;

  const bottomOffset =
    bottomMenuHeight > 0
      ? bottomMenuHeight + 12
      : Math.max(insets.bottom, 12) + 12;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.wrapper,
        {
          bottom: bottomOffset,
          left: Spacing.two + insets.left,
          right: Spacing.two + insets.right,
        },
      ]}>
      <Animated.View
        entering={FadeInDown.duration(200)}
        exiting={FadeOutDown.duration(160)}
        style={styles.pill}>
        <ActivityIndicator size="small" color={Palette.amberText} />
        <Text style={styles.text} numberOfLines={2}>
          Connecting to MoolTrace server… this may take a moment on first load
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: Spacing.two,
    right: Spacing.two,
    alignItems: 'center',
    zIndex: 999,
  },
  pill: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    backgroundColor: Palette.amberBg,
    borderColor: Palette.amberBorder,
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    shadowColor: '#0F172A',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  text: {
    flex: 1,
    color: Palette.amberText,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
});
