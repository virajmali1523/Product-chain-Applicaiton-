import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { StatusBadge } from '@/components/ui/StatusBadge';
import { Palette, Radii } from '@/constants/theme';

/** Standardized fixed header bar for detail, form, and public screens. */
export function DetailHeader({
  title,
  subtitle,
  backLabel = 'Back',
  onBack,
  status,
  rightAction,
}: {
  title: string;
  subtitle?: string;
  backLabel?: string;
  onBack?: () => void;
  status?: string | null;
  rightAction?: ReactNode;
}) {
  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityLabel={backLabel}
        onPress={handleBack}
        style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}>
        <ArrowLeft color={Palette.forest} size={18} />
      </Pressable>

      <View style={styles.copy}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {status ? <StatusBadge value={status} /> : null}
      {rightAction}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    flexShrink: 0,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  title: {
    color: Palette.forest,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subtitle: {
    color: Palette.muted,
    fontSize: 12,
  },
});
