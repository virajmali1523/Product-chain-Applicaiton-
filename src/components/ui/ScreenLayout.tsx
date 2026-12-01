import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import {
  RefreshControl,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppKeyboardAwareScrollView } from '@/components/KeyboardShell';
import { Palette } from '@/constants/theme';
import { GlassSurface } from './GlassSurface';

export interface ScreenLayoutProps {
  children: ReactNode;
  /** Non-scrolling fixed glassmorphic header bar. */
  header?: ReactNode;
  /** Non-scrolling fixed glassmorphic bottom action bar. */
  footer?: ReactNode;
  /** Set true when rendered inside a bottom tab navigator (tab bar handles bottom safe area). */
  inTabs?: boolean;
  /** Disable scrolling when rendering a full-bleed camera or centered view. */
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  /** Apply top safe-area inset even when no fixed header is provided. */
  applyTopInset?: boolean;
  /** Constrain content width for responsive tablet/desktop web views. */
  maxWidth?: number;
}

/**
 * Enterprise edge-to-edge screen shell enforcing:
 * 1) Fixed top glass header
 * 2) Flex-1 keyboard-aware scrollable body
 * 3) Fixed bottom glass footer
 */
export function ScreenLayout({
  children,
  header,
  footer,
  inTabs = false,
  scroll = true,
  refreshing = false,
  onRefresh,
  contentStyle,
  applyTopInset = true,
  maxWidth,
}: ScreenLayoutProps) {
  const insets = useSafeAreaInsets();

  const bodyBottomPadding = footer
    ? 24
    : inTabs
      ? 24
      : Math.max(28, insets.bottom + 16);

  const bodyTopPadding = !header && applyTopInset ? insets.top + 16 : 16;

  const responsiveContainer: ViewStyle | undefined = maxWidth
    ? { width: '100%', maxWidth, alignSelf: 'center' }
    : undefined;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[Palette.canvas, '#EDF4EF', Palette.canvas]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      {header ? (
        <GlassSurface style={styles.headerShell}>
          <View
            style={[
              styles.headerInner,
              responsiveContainer,
              {
                paddingTop: insets.top + 8,
                paddingLeft: 16 + insets.left,
                paddingRight: 16 + insets.right,
              },
            ]}>
            {header}
          </View>
        </GlassSurface>
      ) : null}

      <View style={styles.bodyWrap}>
        {scroll ? (
          <AppKeyboardAwareScrollView
            bottomOffset={24}
            contentContainerStyle={[
              styles.scrollContent,
              responsiveContainer,
              {
                paddingTop: bodyTopPadding,
                paddingBottom: bodyBottomPadding,
                paddingLeft: 16 + insets.left,
                paddingRight: 16 + insets.right,
              },
              contentStyle,
            ]}
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  colors={[Palette.forest]}
                  onRefresh={onRefresh}
                  refreshing={refreshing}
                  tintColor={Palette.forest}
                />
              ) : undefined
            }>
            {children}
          </AppKeyboardAwareScrollView>
        ) : (
          <View
            style={[
              styles.nonScrollContent,
              responsiveContainer,
              {
                paddingTop: !header && applyTopInset ? insets.top : 0,
                paddingBottom: !footer && !inTabs ? insets.bottom : 0,
                paddingLeft: insets.left,
                paddingRight: insets.right,
              },
            ]}>
            {children}
          </View>
        )}
      </View>

      {footer ? (
        <GlassSurface style={styles.footerShell}>
          <View
            style={[
              styles.footerInner,
              responsiveContainer,
              {
                paddingBottom: inTabs ? 12 : Math.max(14, insets.bottom + 6),
                paddingLeft: 16 + insets.left,
                paddingRight: 16 + insets.right,
              },
            ]}>
            {footer}
          </View>
        </GlassSurface>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  headerShell: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Palette.border,
    zIndex: 10,
  },
  headerInner: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  bodyWrap: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 16,
  },
  nonScrollContent: {
    flex: 1,
  },
  footerShell: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.border,
    zIndex: 10,
  },
  footerInner: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
});
