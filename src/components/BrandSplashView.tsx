import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Palette } from '@/constants/theme';

const BRAND_ICON = require('../../assets/images/brand-icon.png');

/**
 * Branded MoolTrace splash view displayed during cold-start session hydration
 * and as a cohesive continuation of the native splash screen.
 */
export function BrandSplashView({
  label = 'Restoring your MoolTrace session…',
}: {
  label?: string;
}) {
  const insets = useSafeAreaInsets();

  return (
    <LinearGradient
      colors={['#0E281C', '#133626', '#18422F']}
      end={{ x: 1, y: 1 }}
      start={{ x: 0, y: 0 }}
      style={[
        styles.container,
        {
          paddingTop: insets.top + 24,
          paddingBottom: Math.max(insets.bottom, 16) + 24,
        },
      ]}>
      <StatusBar style="light" />

      <View style={styles.center}>
        <View style={styles.iconFrame}>
          <View style={styles.glow} />
          <Image
            accessibilityLabel="MoolTrace app icon"
            contentFit="contain"
            source={BRAND_ICON}
            style={styles.icon}
          />
        </View>

        <View style={styles.brandCopy}>
          <Text style={styles.title}>MoolTrace</Text>
          <Text style={styles.subtitle}>Botanical Traceability</Text>
        </View>
      </View>

      <View style={styles.footer}>
        <ActivityIndicator color="#9DE0B5" size="small" />
        <Text style={styles.statusText}>{label}</Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  iconFrame: {
    width: 132,
    height: 132,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(82, 183, 136, 0.20)',
  },
  icon: {
    width: 116,
    height: 116,
  },
  brandCopy: {
    alignItems: 'center',
    gap: 6,
  },
  title: {
    color: Palette.white,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  subtitle: {
    color: '#A5D0B9',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 28,
  },
  statusText: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 13,
    fontWeight: '500',
  },
});
