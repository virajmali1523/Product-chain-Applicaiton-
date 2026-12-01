import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Palette } from '@/constants/theme';

/**
 * Enterprise glassmorphic container with BlurView on iOS/Web and
 * crisp frosted semi-transparent fill on Android.
 */
export function GlassSurface({
  children,
  intensity = 50,
  style,
}: {
  children: ReactNode;
  intensity?: number;
  style?: StyleProp<ViewStyle>;
}) {
  if (Platform.OS === 'android') {
    return (
      <View style={[styles.androidGlass, style]}>
        {children}
      </View>
    );
  }

  return (
    <BlurView intensity={intensity} style={[styles.blurBase, style]} tint="light">
      <View style={styles.tintOverlay}>{children}</View>
    </BlurView>
  );
}

const styles = StyleSheet.create({
  blurBase: {
    overflow: 'hidden',
  },
  tintOverlay: {
    backgroundColor: Palette.glassFill,
  },
  androidGlass: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
  },
});
