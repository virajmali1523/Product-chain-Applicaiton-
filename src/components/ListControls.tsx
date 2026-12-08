import { ArrowDownUp } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Palette, Radii } from '@/constants/theme';

export interface SortOption<T extends string = string> {
  label: string;
  value: T;
}

export const DEFAULT_LIST_SORTS: SortOption[] = [
  { label: 'Newest', value: '-created_at' },
  { label: 'Oldest', value: 'created_at' },
];

export const TRANSFER_SORTS: SortOption[] = [
  { label: 'Newest', value: '-transfer_date' },
  { label: 'Oldest', value: 'transfer_date' },
];

/** Horizontal sort-pill strip for list and queue screens. */
export function SortBar<T extends string>({
  options,
  value,
  onChange,
}: {
  options: SortOption<T>[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <ScrollView
      contentContainerStyle={styles.sortScroll}
      horizontal
      showsHorizontalScrollIndicator={false}>
      <View style={styles.sortPrefix}>
        <ArrowDownUp color={Palette.muted} size={13} />
        <Text style={styles.sortPrefixText}>Sort</Text>
      </View>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.sortChip, active && styles.sortChipActive]}>
            <Text
              style={[
                styles.sortChipText,
                active && styles.sortChipTextActive,
              ]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Clean two-option segmented tab control separating creation forms from records lists. */
export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { label: string; value: T; count?: number }[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <View style={styles.segmentWrap}>
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <Pressable
            key={tab.value}
            onPress={() => onChange(tab.value)}
            style={[styles.segmentTab, active && styles.segmentTabActive]}>
            <Text
              numberOfLines={1}
              style={[
                styles.segmentText,
                active && styles.segmentTextActive,
              ]}>
              {tab.label}
              {tab.count !== undefined ? ` (${tab.count})` : ''}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  sortScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  sortPrefix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 2,
  },
  sortPrefixText: {
    color: Palette.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  sortChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.full,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.white,
  },
  sortChipActive: {
    backgroundColor: Palette.forest,
    borderColor: Palette.forest,
  },
  sortChipText: {
    color: Palette.ink,
    fontSize: 12,
    fontWeight: '600',
  },
  sortChipTextActive: {
    color: Palette.white,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: '#E8EFE9',
    borderRadius: Radii.lg,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  segmentTab: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentTabActive: {
    backgroundColor: Palette.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  segmentText: {
    color: Palette.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: Palette.forest,
    fontWeight: '700',
  },
});
