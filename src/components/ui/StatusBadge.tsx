import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { formatStatusLabel, getStatusStyle } from '@/constants/status';
import { Radii } from '@/constants/theme';

export interface StatusBadgeProps {
  value?: string | null;
  style?: StyleProp<ViewStyle>;
}

/** Pill badge displaying a color-coded workflow status. */
export function StatusBadge({ value, style }: StatusBadgeProps) {
  const tone = getStatusStyle(value);
  return (
    <View style={[styles.badge, { backgroundColor: tone.backgroundColor }, style]}>
      <Text style={[styles.label, { color: tone.textColor }]} numberOfLines={1}>
        {formatStatusLabel(value)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexShrink: 0,
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'capitalize',
    flexShrink: 1,
  },
});
