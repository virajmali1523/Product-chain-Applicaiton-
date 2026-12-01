import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, CheckCircle2, X } from 'lucide-react-native';

import { Palette, Radii } from '@/constants/theme';

type ToastTone = 'success' | 'error';

interface ToastItem {
  id: number;
  title: string;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone, title?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<ToastItem[]>([]);
  const seqRef = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastTone = 'success', title?: string) => {
      const id = ++seqRef.current;
      const defaultTitle =
        tone === 'error' ? 'Action could not be completed' : 'Saved';
      setItems((current) => [
        ...current.slice(-2),
        { id, title: title ?? defaultTitle, message, tone },
      ]);
      setTimeout(() => {
        dismiss(id);
      }, 4500);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {items.length > 0 && (
        <View
          pointerEvents="box-none"
          style={[
            styles.region,
            {
              top: insets.top + 8,
              left: 14 + insets.left,
              right: 14 + insets.right,
            },
          ]}>
          {items.map((item) => {
            const isError = item.tone === 'error';
            return (
              <View
                key={item.id}
                style={[styles.toast, isError && styles.toastError]}>
                {isError ? (
                  <AlertCircle color={Palette.red} size={18} style={styles.icon} />
                ) : (
                  <CheckCircle2
                    color={Palette.forest}
                    size={18}
                    style={styles.icon}
                  />
                )}
                <View style={styles.copy}>
                  <Text
                    style={[styles.title, isError && styles.titleError]}
                    numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.message} numberOfLines={3}>
                    {item.message}
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel="Dismiss notification"
                  onPress={() => dismiss(item.id)}
                  style={styles.closeBtn}>
                  <X color={Palette.muted} size={15} />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (!value) {
    throw new Error('useToast must be used within ToastProvider.');
  }
  return value;
}

const styles = StyleSheet.create({
  region: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 1000,
    gap: 8,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderColor: '#d6e9db',
    borderRadius: Radii.md,
    backgroundColor: Palette.paper,
    padding: 12,
    shadowColor: '#152e20',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 5,
  },
  toastError: {
    borderColor: Palette.redBorder,
  },
  icon: {
    marginTop: 1,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: Palette.forest,
    fontSize: 13,
    fontWeight: '700',
  },
  titleError: {
    color: Palette.red,
  },
  message: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
