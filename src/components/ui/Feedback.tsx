import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react-native';

import { Palette, Radii } from '@/constants/theme';
import { Button } from './Button';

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
}: {
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.centeredBox}>
      <Info color={Palette.sage} size={22} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.mutedText}>{message}</Text>
      {action ? <View style={styles.actionWrap}>{action}</View> : null}
    </View>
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
  emptyTitle: {
    color: Palette.forest,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  mutedText: {
    color: Palette.muted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  actionWrap: {
    marginTop: 8,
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
