import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Factory,
  FileImage,
  FileSearch,
  FlaskConical,
  Inbox,
  Info,
  PackageOpen,
  QrCode,
  SearchX,
  Sprout,
  Truck,
} from 'lucide-react-native';

import { Palette, Radii } from '@/constants/theme';
import { Button } from './Button';

export type EmptyStateVariant =
  | 'default'
  | 'search'
  | 'notFound'
  | 'batch'
  | 'transfer'
  | 'lab'
  | 'manufacturing'
  | 'product'
  | 'qr'
  | 'evidence'
  | 'history';

function resolveEmptyVariant(
  title: string,
  message: string,
  explicit?: EmptyStateVariant,
): EmptyStateVariant {
  if (explicit) return explicit;
  const text = `${title} ${message}`.toLowerCase();
  if (text.includes('matching') || text.includes('search') || text.includes('option')) {
    return 'search';
  }
  if (text.includes('not found') || text.includes('missing') || text.includes('no longer pending')) {
    return 'notFound';
  }
  if (text.includes('qr')) return 'qr';
  if (text.includes('evidence') || text.includes('uploaded')) return 'evidence';
  if (text.includes('lab') || text.includes('test') || text.includes('parameter')) return 'lab';
  if (text.includes('transfer') || text.includes('incoming')) return 'transfer';
  if (text.includes('manufacturing') || text.includes('run')) return 'manufacturing';
  if (text.includes('product')) return 'product';
  if (text.includes('history') || text.includes('workflow')) return 'history';
  if (text.includes('batch') || text.includes('inventory') || text.includes('input') || text.includes('herb')) {
    return 'batch';
  }
  return 'default';
}

function renderVariantIcon(variant: EmptyStateVariant, compact: boolean) {
  const size = compact ? 20 : 23;
  const strokeWidth = 1.85;
  switch (variant) {
    case 'search':
      return <SearchX color={Palette.forest} size={size} strokeWidth={strokeWidth} />;
    case 'notFound':
      return <FileSearch color={Palette.forest} size={size} strokeWidth={strokeWidth} />;
    case 'batch':
      return <Sprout color={Palette.forest} size={size} strokeWidth={strokeWidth} />;
    case 'transfer':
      return <Truck color={Palette.forest} size={size} strokeWidth={strokeWidth} />;
    case 'lab':
      return <FlaskConical color={Palette.forest} size={size} strokeWidth={strokeWidth} />;
    case 'manufacturing':
      return <Factory color={Palette.forest} size={size} strokeWidth={strokeWidth} />;
    case 'product':
      return <PackageOpen color={Palette.forest} size={size} strokeWidth={strokeWidth} />;
    case 'qr':
      return <QrCode color={Palette.forest} size={size} strokeWidth={strokeWidth} />;
    case 'evidence':
      return <FileImage color={Palette.forest} size={size} strokeWidth={strokeWidth} />;
    case 'history':
      return <Clock3 color={Palette.forest} size={size} strokeWidth={strokeWidth} />;
    default:
      return <Inbox color={Palette.forest} size={size} strokeWidth={strokeWidth} />;
  }
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <View style={styles.pageHeader}>
      <View style={styles.pageHeaderCopy}>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.pageTitle}>{title}</Text>
        {description ? <Text style={styles.pageDescription}>{description}</Text> : null}
      </View>
      {actions ? <View style={styles.pageActions}>{actions}</View> : null}
    </View>
  );
}

export function LoadingState({ label = 'Loading records…' }: { label?: string }) {
  return (
    <View style={styles.centeredBox}>
      <ActivityIndicator color={Palette.forest} size="small" />
      <Text style={styles.mutedText}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  title,
  message,
  action,
  icon,
  variant,
  badge,
  compact = false,
}: {
  title: string;
  message: string;
  action?: ReactNode;
  icon?: ReactNode;
  variant?: EmptyStateVariant;
  badge?: string;
  compact?: boolean;
}) {
  const resolvedVariant = resolveEmptyVariant(title, message, variant);
  const pillText =
    badge ??
    (resolvedVariant === 'search' || resolvedVariant === 'notFound'
      ? 'No data found'
      : undefined);

  const entrance = useSharedValue(0);
  const orbit = useSharedValue(0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    entrance.value = withTiming(1, {
      duration: 300,
      easing: Easing.out(Easing.cubic),
    });
    orbit.value = withRepeat(
      withTiming(360, {
        duration: 20_000,
        easing: Easing.linear,
      }),
      -1,
      false,
    );
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [entrance, orbit, pulse]);

  const cardMotion = useAnimatedStyle(() => ({
    opacity: entrance.value,
    transform: [{ translateY: interpolate(entrance.value, [0, 1], [10, 0]) }],
  }));

  const orbitStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${orbit.value}deg` }],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.value, [0, 1], [0.45, 0.9]),
    transform: [{ scale: interpolate(pulse.value, [0, 1], [0.94, 1.1]) }],
  }));

  const coreStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(pulse.value, [0, 1], [1, -1.5]) }],
  }));

  return (
    <Animated.View style={cardMotion}>
      <LinearGradient
        colors={['#FAFDFB', '#F2F7F4']}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={[styles.emptyCard, compact && styles.emptyCardCompact]}>
        <View style={[styles.medallionStage, compact && styles.medallionStageCompact]}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.medallionHalo,
              compact && styles.medallionHaloCompact,
              haloStyle,
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.medallionRing,
              compact && styles.medallionRingCompact,
              orbitStyle,
            ]}>
            <View style={styles.nodeDotTop} />
            <View style={styles.nodeDotBottom} />
          </Animated.View>
          <Animated.View
            style={[
              styles.medallionCore,
              compact && styles.medallionCoreCompact,
              coreStyle,
            ]}>
            {icon ?? renderVariantIcon(resolvedVariant, compact)}
          </Animated.View>
        </View>

        {pillText ? (
          <View style={styles.emptyBadge}>
            <Text style={styles.emptyBadgeText}>{pillText}</Text>
          </View>
        ) : null}

        <Text style={[styles.emptyTitle, compact && styles.emptyTitleCompact]}>
          {title}
        </Text>
        <Text style={styles.emptyMessage}>{message}</Text>
        {action ? <View style={styles.actionWrap}>{action}</View> : null}
      </LinearGradient>
    </Animated.View>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <View accessibilityRole="alert" style={[styles.alert, styles.alertError]}>
      <AlertCircle color={Palette.redText} size={18} style={styles.alertIcon} />
      <Text style={[styles.alertText, { color: Palette.redText }]}>{message}</Text>
      {onRetry ? (
        <Button onPress={onRetry} variant="secondary" style={styles.retryButton}>
          Retry
        </Button>
      ) : null}
    </View>
  );
}

export function InlineSuccess({ children }: { children: ReactNode }) {
  return (
    <View style={[styles.alert, styles.alertSuccess]}>
      <CheckCircle2 color={Palette.greenText} size={18} style={styles.alertIcon} />
      <Text style={[styles.alertText, { color: Palette.greenText }]}>{children}</Text>
    </View>
  );
}

export function InlineNotice({ children }: { children: ReactNode }) {
  return (
    <View style={[styles.alert, styles.alertWarning]}>
      <Info color={Palette.amberText} size={18} style={styles.alertIcon} />
      <Text style={[styles.alertText, { color: Palette.amberText }]}>{children}</Text>
    </View>
  );
}

export function FieldError({ children }: { children?: string | null }) {
  if (!children) return null;
  return <Text style={styles.fieldError}>{children}</Text>;
}

export function KeyValueRow({
  label,
  value,
  isLast = false,
}: {
  label: string;
  value: string;
  isLast?: boolean;
}) {
  return (
    <View style={[styles.kvRow, isLast && styles.kvRowLast]}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={styles.kvValue}>{value || '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pageHeader: {
    gap: 12,
  },
  pageHeaderCopy: {
    gap: 4,
    minWidth: 0,
  },
  eyebrow: {
    color: Palette.sage,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  pageTitle: {
    color: Palette.forest,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.6,
    lineHeight: 30,
  },
  pageDescription: {
    color: Palette.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  pageActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  centeredBox: {
    minHeight: 140,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: '#DFEAE2',
    paddingVertical: 26,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyCardCompact: {
    paddingVertical: 18,
    paddingHorizontal: 16,
    gap: 6,
  },
  medallionStage: {
    width: 82,
    height: 82,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  medallionStageCompact: {
    width: 68,
    height: 68,
  },
  medallionHalo: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#DFF1E5',
  },
  medallionHaloCompact: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  medallionRing: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#C2DAC8',
  },
  medallionRingCompact: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  medallionCore: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: Palette.paper,
    borderWidth: 1,
    borderColor: '#D6E6DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  medallionCoreCompact: {
    width: 42,
    height: 42,
    borderRadius: 13,
  },
  nodeDotTop: {
    position: 'absolute',
    top: 4,
    right: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.paper,
    borderWidth: 2,
    borderColor: Palette.sage,
  },
  nodeDotBottom: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#8ED7AD',
  },
  emptyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radii.full,
    backgroundColor: Palette.sageSoft,
    borderWidth: 1,
    borderColor: Palette.sageBorder,
  },
  emptyBadgeText: {
    color: Palette.forest,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  emptyTitle: {
    color: Palette.forest,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  emptyTitleCompact: {
    fontSize: 15,
  },
  emptyMessage: {
    color: '#5B6B7F',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 290,
  },
  mutedText: {
    color: Palette.muted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  actionWrap: {
    marginTop: 6,
  },
  alert: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  alertError: {
    borderColor: Palette.redBorder,
    backgroundColor: '#FFF7F6',
  },
  alertSuccess: {
    borderColor: Palette.greenBorder,
    backgroundColor: '#F3FBF5',
  },
  alertWarning: {
    borderColor: Palette.amberBorder,
    backgroundColor: '#FFF9EB',
  },
  alertIcon: {
    flexShrink: 0,
  },
  alertText: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  retryButton: {
    minHeight: 36,
    paddingHorizontal: 12,
  },
  fieldError: {
    color: Palette.red,
    fontSize: 12,
    marginTop: 2,
  },
  kvRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderLight,
  },
  kvRowLast: {
    borderBottomWidth: 0,
  },
  kvLabel: {
    color: Palette.muted,
    fontSize: 13,
    flex: 1,
    minWidth: 90,
  },
  kvValue: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'right',
    flex: 1.2,
    minWidth: 110,
    fontVariant: ['tabular-nums'],
  },
});
