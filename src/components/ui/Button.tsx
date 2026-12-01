import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Palette, Radii } from '@/constants/theme';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'danger-solid'
  | 'quiet';

export interface ButtonProps extends Omit<PressableProps, 'style'> {
  children: ReactNode;
  variant?: ButtonVariant;
  fullWidth?: boolean;
  loading?: boolean;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

const VARIANT_STYLES: Record<
  ButtonVariant,
  { bg: string; border: string; text: string; pressedBg: string }
> = {
  primary: {
    bg: Palette.forest,
    border: Palette.forest,
    text: Palette.white,
    pressedBg: Palette.forestDark,
  },
  secondary: {
    bg: Palette.paper,
    border: Palette.border,
    text: Palette.ink,
    pressedBg: Palette.surfaceTint,
  },
  danger: {
    bg: '#FFF8F7',
    border: Palette.redBorder,
    text: Palette.red,
    pressedBg: Palette.redBg,
  },
  'danger-solid': {
    bg: Palette.red,
    border: Palette.red,
    text: Palette.white,
    pressedBg: '#911C12',
  },
  quiet: {
    bg: 'transparent',
    border: 'transparent',
    text: Palette.muted,
    pressedBg: Palette.surfaceMuted,
  },
};

/** Enterprise mobile button with 12px radius and subtle tactile press scale. */
export function Button({
  children,
  variant = 'primary',
  fullWidth = false,
  loading = false,
  disabled = false,
  iconLeft,
  iconRight,
  style,
  ...props
}: ButtonProps) {
  const palette = VARIANT_STYLES[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        variant === 'quiet' && styles.quiet,
        fullWidth && styles.fullWidth,
        {
          backgroundColor: pressed && !isDisabled ? palette.pressedBg : palette.bg,
          borderColor: palette.border,
          opacity: isDisabled ? 0.55 : pressed ? 0.92 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.985 : 1 }],
        },
        style,
      ]}
      {...props}>
      {loading ? (
        <ActivityIndicator color={palette.text} size="small" />
      ) : (
        iconLeft && <View style={styles.iconSlot}>{iconLeft}</View>
      )}
      {typeof children === 'string' || typeof children === 'number' ? (
        <Text style={[styles.label, { color: palette.text }]} numberOfLines={1}>
          {children}
        </Text>
      ) : (
        children
      )}
      {!loading && iconRight ? <View style={styles.iconSlot}>{iconRight}</View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    minWidth: 0,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  quiet: {
    minHeight: 40,
  },
  fullWidth: {
    width: '100%',
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
