import { BlurView } from 'expo-blur';
import { AlertTriangle } from 'lucide-react-native';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Palette, Radii } from '@/constants/theme';
import { Button } from './Button';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Glassmorphic confirmation dialog guarding irreversible user actions. */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      animationType="fade"
      navigationBarTranslucent
      onRequestClose={onCancel}
      statusBarTranslucent
      transparent
      visible={visible}>
      <SafeAreaProvider>
        <View style={styles.backdrop}>
          {Platform.OS === 'ios' ? (
            <BlurView intensity={30} style={StyleSheet.absoluteFill} tint="dark" />
          ) : null}
          <Pressable onPress={loading ? undefined : onCancel} style={StyleSheet.absoluteFill} />

          <SafeAreaView style={styles.cardSafe}>
            <View style={styles.card}>
              <View
                style={[
                  styles.iconWrap,
                  tone === 'danger' ? styles.iconDanger : styles.iconPrimary,
                ]}>
                <AlertTriangle
                  color={tone === 'danger' ? Palette.red : Palette.forest}
                  size={22}
                />
              </View>

              <Text style={styles.title}>{title}</Text>
              <Text style={styles.message}>{message}</Text>

              <View style={styles.actions}>
                <Button
                  disabled={loading}
                  onPress={onCancel}
                  style={styles.btn}
                  variant="secondary">
                  {cancelLabel}
                </Button>
                <Button
                  loading={loading}
                  onPress={onConfirm}
                  style={styles.btn}
                  variant={tone === 'danger' ? 'danger-solid' : 'primary'}>
                  {confirmLabel}
                </Button>
              </View>
            </View>
          </SafeAreaView>
        </View>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: Palette.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  cardSafe: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Palette.glassBorder,
    padding: 24,
    alignItems: 'center',
    gap: 12,
    shadowColor: '#0f2319',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.2,
    shadowRadius: 32,
    elevation: 8,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconDanger: {
    backgroundColor: Palette.redBg,
  },
  iconPrimary: {
    backgroundColor: Palette.sageSoft,
  },
  title: {
    color: Palette.ink,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  message: {
    color: Palette.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginTop: 8,
  },
  btn: {
    flex: 1,
  },
});
