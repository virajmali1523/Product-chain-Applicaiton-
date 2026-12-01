import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { subscribeSlowNetwork } from '@/api';
import { Palette, Radii, Spacing } from '@/constants/theme';

/**
 * Non-intrusive top banner shown when requests take longer than 5 seconds
 * (e.g., while Render wakes a sleeping backend container).
 */
export function SlowNetworkBanner() {
  const [visible, setVisible] = useState(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    return subscribeSlowNetwork(setVisible);
  }, []);

  if (!visible) return null;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.wrapper,
        {
          top: insets.top + Spacing.one,
          left: Spacing.two + insets.left,
          right: Spacing.two + insets.right,
        },
      ]}>
      <View style={styles.pill}>
        <ActivityIndicator size="small" color={Palette.amberText} />
        <Text style={styles.text} numberOfLines={2}>
          Connecting to MoolTrace server… this may take a moment on first load
        </Text>
      </View>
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
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  text: {
    flex: 1,
    color: Palette.amberText,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
});
