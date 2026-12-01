import { Search, X } from 'lucide-react-native';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { useNotifyInputFocused } from '@/components/KeyboardShell';
import { Button } from '@/components/ui';
import { Palette, Radii } from '@/constants/theme';

/** Responsive mobile search input with adaptive wrapping on narrow or scaled displays. */
export function SearchBar({
  value,
  onChangeText,
  onSubmit,
  placeholder = 'Search…',
}: {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  placeholder?: string;
}) {
  const notifyInputFocused = useNotifyInputFocused();
  const { width, fontScale } = useWindowDimensions();
  const stackVertically = width < 350 || fontScale >= 1.3;

  return (
    <View style={[styles.row, stackVertically && styles.rowStacked]}>
      <View
        style={[
          styles.inputWrap,
          stackVertically ? styles.inputWrapStacked : styles.inputWrapFlex,
        ]}>
        <Search color={Palette.mutedLight} size={16} style={styles.searchIcon} />
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={onChangeText}
          onFocus={(event) => notifyInputFocused(event.target)}
          onSubmitEditing={onSubmit}
          placeholder={placeholder}
          placeholderTextColor="#9AA6B2"
          returnKeyType="search"
          style={styles.input}
          value={value}
        />
        {value ? (
          <Pressable
            accessibilityLabel="Clear search"
            onPress={() => onChangeText('')}
            style={styles.clearBtn}>
            <X color={Palette.muted} size={15} />
          </Pressable>
        ) : null}
      </View>
      <Button
        fullWidth={stackVertically}
        onPress={onSubmit}
        style={[styles.searchBtn, !stackVertically && styles.searchBtnInline]}
        variant="secondary">
        Search
      </Button>
    </View>
  );
}

/** Compact pagination bar for mobile paginated lists. */
export function PaginationBar({
  count,
  page,
  pageSize = 20,
  onChange,
  disabled,
}: {
  count: number;
  page: number;
  pageSize?: number;
  onChange: (nextPage: number) => void;
  disabled?: boolean;
}) {
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  if (totalPages <= 1) return null;

  return (
    <View style={styles.pagination}>
      <Text style={styles.pageText}>
        Page {page} of {totalPages} · {count} records
      </Text>
      <View style={styles.pageButtons}>
        <Button
          disabled={disabled || page <= 1}
          onPress={() => onChange(page - 1)}
          style={styles.pageBtn}
          variant="secondary">
          Previous
        </Button>
        <Button
          disabled={disabled || page >= totalPages}
          onPress={() => onChange(page + 1)}
          style={styles.pageBtn}
          variant="secondary">
          Next
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  rowStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  inputWrap: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radii.md,
    backgroundColor: Palette.paper,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputWrapFlex: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  inputWrapStacked: {
    width: '100%',
  },
  searchIcon: {
    flexShrink: 0,
  },
  input: {
    flex: 1,
    minWidth: 0,
    color: Palette.ink,
    fontSize: 14,
    paddingVertical: 0,
  },
  clearBtn: {
    padding: 4,
    flexShrink: 0,
  },
  searchBtn: {
    minHeight: 46,
    paddingHorizontal: 14,
  },
  searchBtnInline: {
    flexShrink: 0,
  },
  pagination: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 8,
  },
  pageText: {
    color: Palette.muted,
    fontSize: 12,
    flexShrink: 1,
    minWidth: 110,
    fontVariant: ['tabular-nums'],
  },
  pageButtons: {
    flexDirection: 'row',
    gap: 8,
    flexShrink: 0,
  },
  pageBtn: {
    minHeight: 38,
    paddingHorizontal: 14,
  },
});
