import { useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { Check, ChevronDown, Eye, EyeOff, X } from 'lucide-react-native';

import { useNotifyInputFocused } from '@/components/KeyboardShell';
import { Palette, Radii } from '@/constants/theme';
import { EmptyState, FieldError } from './Feedback';
import { ModalSafeView } from './ModalSafeView';

export interface FormFieldProps extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  multiline?: boolean;
  /** Shows an eye button to toggle visibility on `secureTextEntry` fields (default: true). */
  passwordToggle?: boolean;
}

/** Standard labeled text input or multiline textarea with 12px radius. */
export function FormField({
  label,
  error,
  hint,
  required,
  multiline,
  passwordToggle = true,
  secureTextEntry,
  style,
  ...inputProps
}: FormFieldProps) {
  const [focused, setFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const notifyInputFocused = useNotifyInputFocused();
  const showPasswordToggle = Boolean(secureTextEntry && !multiline && passwordToggle);

  const textInput = (
    <TextInput
      multiline={multiline}
      onBlur={(event) => {
        setFocused(false);
        inputProps.onBlur?.(event);
      }}
      onFocus={(event) => {
        setFocused(true);
        notifyInputFocused(event.target);
        inputProps.onFocus?.(event);
      }}
      placeholderTextColor="#A5AFBA"
      secureTextEntry={Boolean(secureTextEntry && !passwordVisible)}
      style={[
        showPasswordToggle ? styles.inputInner : styles.input,
        multiline && styles.textarea,
        !showPasswordToggle && focused && styles.inputFocused,
        !showPasswordToggle && error ? styles.inputError : null,
        !showPasswordToggle && inputProps.editable === false && styles.inputReadonly,
        style,
      ]}
      textAlignVertical={multiline ? 'top' : 'center'}
      {...inputProps}
    />
  );

  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      {showPasswordToggle ? (
        <View
          style={[
            styles.inputShell,
            focused && styles.inputFocused,
            error ? styles.inputError : null,
            inputProps.editable === false && styles.inputReadonly,
          ]}>
          {textInput}
          <Pressable
            accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'}
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => setPasswordVisible((prev) => !prev)}
            style={({ pressed }) => [styles.eyeButton, pressed && styles.eyePressed]}>
            {passwordVisible ? (
              <EyeOff color={Palette.muted} size={18} />
            ) : (
              <Eye color={Palette.muted} size={18} />
            )}
          </Pressable>
        </View>
      ) : (
        textInput
      )}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      <FieldError>{error}</FieldError>
    </View>
  );
}

export interface SelectOption {
  label: string;
  value: string;
  subtitle?: string;
}

/** Accessible modal picker replacing HTML select on mobile. */
export function SelectField({
  label,
  value,
  options,
  placeholder = 'Select an option',
  onSelect,
  error,
  hint,
  required,
  disabled,
  searchable = true,
  searchPlaceholder = 'Search options…',
}: {
  label: string;
  value: string;
  options: SelectOption[];
  placeholder?: string;
  onSelect: (value: string) => void;
  error?: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = options.find((opt) => opt.value === value);
  const cleanQuery = query.trim().toLowerCase();
  const filteredOptions = cleanQuery
    ? options.filter(
        (opt) =>
          opt.label.toLowerCase().includes(cleanQuery) ||
          (opt.subtitle?.toLowerCase().includes(cleanQuery) ?? false),
      )
    : options;

  const closeModal = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          styles.selectTrigger,
          error ? styles.inputError : null,
          disabled && styles.inputReadonly,
        ]}>
        <Text
          numberOfLines={1}
          style={[styles.selectText, !selected && styles.selectPlaceholder]}>
          {selected ? selected.label : placeholder}
        </Text>
        <ChevronDown color={Palette.muted} size={18} />
      </Pressable>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      <FieldError>{error}</FieldError>

      <Modal
        animationType="slide"
        navigationBarTranslucent
        onRequestClose={closeModal}
        presentationStyle="pageSheet"
        statusBarTranslucent
        visible={open}>
        <ModalSafeView backgroundColor={Palette.paper}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{label}</Text>
            <Pressable
              accessibilityLabel="Close picker"
              onPress={closeModal}
              style={styles.closeBtn}>
              <X color={Palette.ink} size={20} />
            </Pressable>
          </View>
          {searchable ? (
            <View style={styles.modalSearchWrap}>
              <TextInput
                autoCapitalize="none"
                autoCorrect={false}
                clearButtonMode="while-editing"
                onChangeText={setQuery}
                placeholder={searchPlaceholder}
                placeholderTextColor="#9AA6B2"
                style={styles.modalSearchInput}
                value={query}
              />
            </View>
          ) : null}
          <FlatList
            contentContainerStyle={styles.modalList}
            data={filteredOptions}
            keyExtractor={(item) => item.value}
            ListEmptyComponent={
              <EmptyState
                badge="No data found"
                compact
                message={
                  cleanQuery
                    ? `No matches found for "${query}".`
                    : 'Eligible options will appear here once records are ready.'
                }
                title="No options available"
                variant="search"
              />
            }
            renderItem={({ item }) => {
              const isSelected = item.value === value;
              return (
                <Pressable
                  onPress={() => {
                    onSelect(item.value);
                    closeModal();
                  }}
                  style={[styles.optionRow, isSelected && styles.optionRowSelected]}>
                  <View style={styles.optionCopy}>
                    <Text
                      style={[
                        styles.optionLabel,
                        isSelected && styles.optionLabelSelected,
                      ]}>
                      {item.label}
                    </Text>
                    {item.subtitle ? (
                      <Text style={styles.optionSub}>{item.subtitle}</Text>
                    ) : null}
                  </View>
                  {isSelected ? <Check color={Palette.forest} size={18} /> : null}
                </Pressable>
              );
            }}
            style={styles.modalSafe}
          />
        </ModalSafeView>
      </Modal>
    </View>
  );
}

/** Boolean toggle row for mobile forms (e.g., GACP attestation). */
export function SwitchField({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
}) {
  return (
    <Pressable onPress={() => onValueChange(!value)} style={styles.switchRow}>
      <View style={styles.switchCopy}>
        <Text style={styles.label}>{label}</Text>
        {description ? <Text style={styles.hint}>{description}</Text> : null}
      </View>
      <Switch
        onValueChange={onValueChange}
        thumbColor={Palette.white}
        trackColor={{ false: '#CBD5E1', true: Palette.sage }}
        value={value}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  label: {
    color: Palette.inkSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  required: {
    color: Palette.red,
  },
  input: {
    minHeight: 48,
    minWidth: 0,
    borderWidth: 1,
    borderColor: '#DFE5E9',
    borderRadius: Radii.md,
    backgroundColor: Palette.paper,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: Palette.ink,
    fontSize: 14,
  },
  inputShell: {
    minHeight: 48,
    minWidth: 0,
    borderWidth: 1,
    borderColor: '#DFE5E9',
    borderRadius: Radii.md,
    backgroundColor: Palette.paper,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputInner: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    paddingLeft: 14,
    paddingRight: 4,
    paddingVertical: 10,
    color: Palette.ink,
    fontSize: 14,
  },
  eyeButton: {
    width: 42,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyePressed: {
    opacity: 0.65,
  },
  textarea: {
    minHeight: 92,
    paddingTop: 12,
  },
  inputFocused: {
    borderColor: '#69A87E',
  },
  inputError: {
    borderColor: Palette.red,
  },
  inputReadonly: {
    backgroundColor: Palette.surfaceMuted,
    color: Palette.muted,
  },
  hint: {
    color: '#8793A1',
    fontSize: 12,
    lineHeight: 16,
  },
  selectTrigger: {
    minHeight: 48,
    minWidth: 0,
    borderWidth: 1,
    borderColor: '#DFE5E9',
    borderRadius: Radii.md,
    backgroundColor: Palette.paper,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectText: {
    flex: 1,
    minWidth: 0,
    color: Palette.ink,
    fontSize: 14,
  },
  selectPlaceholder: {
    color: '#A5AFBA',
  },
  modalSafe: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: Palette.paper,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  modalTitle: {
    color: Palette.forest,
    fontSize: 16,
    fontWeight: '700',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surfaceMuted,
  },
  modalList: {
    padding: 16,
    paddingBottom: 24,
    gap: 8,
  },
  modalSearchWrap: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: Palette.paper,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderLight,
  },
  modalSearchInput: {
    backgroundColor: Palette.surfaceMuted,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: Palette.ink,
  },
  emptyOptions: {
    color: Palette.muted,
    textAlign: 'center',
    paddingVertical: 24,
    fontSize: 14,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 16,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.paper,
  },
  optionRowSelected: {
    borderColor: '#76B58B',
    backgroundColor: '#F3FAF5',
  },
  optionCopy: {
    flex: 1,
    gap: 2,
  },
  optionLabel: {
    color: Palette.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  optionLabelSelected: {
    color: Palette.forest,
    fontWeight: '700',
  },
  optionSub: {
    color: Palette.muted,
    fontSize: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radii.md,
    backgroundColor: Palette.paper,
  },
  switchCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
});
