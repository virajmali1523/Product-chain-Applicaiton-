import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Beaker, ChevronRight, Factory, Leaf, Sprout } from 'lucide-react-native';

import { ScreenLayout } from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';

/** Shared botanical header and keyboard-aware layout for auth and onboarding flows. */
export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
  header,
  stickyFooter,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  header?: ReactNode;
  stickyFooter?: ReactNode;
}) {
  return (
    <ScreenLayout
      applyTopInset={!header}
      footer={stickyFooter}
      header={header}>
      <LinearGradient
        colors={['#143427', Palette.forest, Palette.forestMid]}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={styles.hero}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <Leaf color={Palette.white} size={20} />
          </View>
          <View>
            <Text style={styles.brandName}>MoolTrace</Text>
            <Text style={styles.brandSub}>Botanical Traceability</Text>
          </View>
        </View>

        <Text style={styles.heroHeadline}>
          Rooted in trust. Traced at every step.
        </Text>

        <View style={styles.pathRow}>
          <View style={styles.pathChip}>
            <Sprout color="#9DE0B5" size={14} />
            <Text style={styles.pathText}>Harvest</Text>
          </View>
          <ChevronRight color="rgba(255,255,255,0.55)" size={13} />
          <View style={styles.pathChip}>
            <Beaker color="#9DE0B5" size={14} />
            <Text style={styles.pathText}>Test</Text>
          </View>
          <ChevronRight color="rgba(255,255,255,0.55)" size={13} />
          <View style={styles.pathChip}>
            <Factory color="#9DE0B5" size={14} />
            <Text style={styles.pathText}>Manufacture</Text>
          </View>
        </View>
      </LinearGradient>

      <View style={styles.card}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
        <View style={styles.formWrap}>{children}</View>
      </View>

      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: Radii.lg,
    padding: 20,
    gap: 14,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    color: Palette.white,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  brandSub: {
    color: 'rgba(255, 255, 255, 0.74)',
    fontSize: 11,
  },
  heroHeadline: {
    color: Palette.white,
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: -0.5,
    lineHeight: 27,
  },
  pathRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  pathChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pathText: {
    color: 'rgba(255, 255, 255, 0.88)',
    fontSize: 12,
    fontWeight: '600',
  },
  card: {
    backgroundColor: Palette.paper,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radii.lg,
    padding: 20,
    gap: 6,
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: Palette.forest,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.05,
          shadowRadius: 16,
        }
      : null),
  },
  eyebrow: {
    color: Palette.sage,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  title: {
    color: Palette.forest,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  description: {
    color: Palette.muted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 8,
  },
  formWrap: {
    gap: 16,
  },
  footer: {
    gap: 12,
    paddingBottom: 8,
  },
});
