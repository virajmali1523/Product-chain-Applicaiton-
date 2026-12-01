import { Children, type ReactNode } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Palette, Radii } from '@/constants/theme';

export interface StatCardProps {
  label: string;
  value: string | number;
  icon: ReactNode;
  caption?: string;
  style?: StyleProp<ViewStyle>;
}

/** Compact, top-aligned frosted KPI card with tabular numerals for role dashboards. */
export function StatCard({ label, value, icon, caption, style }: StatCardProps) {
  return (
    <View style={[styles.card, style]}>
      <View style={styles.topRow}>
        <Text style={styles.label} numberOfLines={2}>
          {label}
        </Text>
        <View style={styles.iconBox}>{icon}</View>
      </View>
      <Text numberOfLines={1} style={styles.value}>
        {value}
      </Text>
      {caption ? (
        <Text style={styles.caption} numberOfLines={1}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Balanced 2-column grid for StatCards. Renders explicit equal-width rows
 * (`flex: 1, flexBasis: 0`) so columns align identically across all screen sizes.
 */
export function StatGrid({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const items = Children.toArray(children);
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }

  return (
    <View style={[styles.grid, style]}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {row.map((item, colIndex) => (
            <View key={colIndex} style={styles.cell}>
              {item}
            </View>
          ))}
          {row.length === 1 ? <View style={styles.cell} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'stretch',
  },
  cell: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  card: {
    flex: 1,
    backgroundColor: Palette.paper,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radii.lg,
    paddingHorizontal: 12,
    paddingVertical: 12,
    justifyContent: 'flex-start',
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: Palette.forest,
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.04,
          shadowRadius: 10,
        }
      : null),
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 6,
    minHeight: 30,
  },
  label: {
    flex: 1,
    color: Palette.muted,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 15,
  },
  iconBox: {
    width: 28,
    height: 28,
    borderRadius: Radii.sm,
    backgroundColor: Palette.sageSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    marginTop: 6,
    color: Palette.forest,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  caption: {
    marginTop: 2,
    color: '#8A97A6',
    fontSize: 11,
    lineHeight: 14,
  },
});
