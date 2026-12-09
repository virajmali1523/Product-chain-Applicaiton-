import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  FadeInDown,
  FadeOutDown,
  LinearTransition,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Palette, Radii } from '@/constants/theme';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: number;
  title: string;
  message: string;
  tone: ToastTone;
  createdAt: number;
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone, title?: string) => void;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

// Shared bottom-menu height & modal viewport registry so toasts always render
// cleanly above the bottom navigation bar (or inside an active native Modal).
let currentBottomMenuHeight = 0;
const bottomMenuListeners = new Set<(height: number) => void>();

let activeModalViewportCount = 0;
const modalViewportListeners = new Set<(count: number) => void>();

function subscribeBottomMenuHeight(listener: () => void): () => void {
  bottomMenuListeners.add(listener);
  return () => {
    bottomMenuListeners.delete(listener);
  };
}

function getBottomMenuHeightSnapshot(): number {
  return currentBottomMenuHeight;
}

export function setBottomMenuHeight(height: number): void {
  const normalized = Math.max(0, Math.round(height));
  if (normalized === currentBottomMenuHeight) return;
  currentBottomMenuHeight = normalized;
  bottomMenuListeners.forEach((listener) => listener(normalized));
}

export function useBottomMenuHeight(): number {
  return useSyncExternalStore(
    subscribeBottomMenuHeight,
    getBottomMenuHeightSnapshot,
    getBottomMenuHeightSnapshot,
  );
}

function subscribeModalViewports(listener: () => void): () => void {
  modalViewportListeners.add(listener);
  return () => {
    modalViewportListeners.delete(listener);
  };
}

function getModalViewportCountSnapshot(): number {
  return activeModalViewportCount;
}

function registerModalViewport(): () => void {
  activeModalViewportCount += 1;
  modalViewportListeners.forEach((listener) =>
    listener(activeModalViewportCount),
  );
  return () => {
    activeModalViewportCount = Math.max(0, activeModalViewportCount - 1);
    modalViewportListeners.forEach((listener) =>
      listener(activeModalViewportCount),
    );
  };
}

function useKeyboardBottomOffset(): number {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const showSub = Keyboard.addListener('keyboardWillShow', (event) => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener('keyboardWillHide', () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return keyboardHeight;
}

function defaultTitleForTone(tone: ToastTone): string {
  switch (tone) {
    case 'error':
      return 'Action could not be completed';
    case 'warning':
      return 'Attention needed';
    case 'info':
      return 'Notice';
    case 'success':
    default:
      return 'Success';
  }
}

interface ToastVisualConfig {
  accentColor: string;
  borderColor: string;
  badgeBg: string;
  titleColor: string;
}

function getToastVisuals(tone: ToastTone): ToastVisualConfig {
  switch (tone) {
    case 'error':
      return {
        accentColor: Palette.red,
        borderColor: Palette.redBorder,
        badgeBg: Palette.redBg,
        titleColor: Palette.red,
      };
    case 'warning':
      return {
        accentColor: Palette.amberText,
        borderColor: Palette.amberBorder,
        badgeBg: Palette.amberBg,
        titleColor: Palette.amberText,
      };
    case 'info':
      return {
        accentColor: Palette.sage,
        borderColor: Palette.sageBorder,
        badgeBg: Palette.sageSoft,
        titleColor: Palette.forest,
      };
    case 'success':
    default:
      return {
        accentColor: Palette.forest,
        borderColor: '#CBE3D2',
        badgeBg: Palette.sageSoft,
        titleColor: Palette.forest,
      };
  }
}

function renderToastIcon(tone: ToastTone, color: string) {
  switch (tone) {
    case 'error':
      return <AlertCircle color={color} size={17} />;
    case 'warning':
      return <AlertTriangle color={color} size={17} />;
    case 'info':
      return <Info color={color} size={17} />;
    case 'success':
    default:
      return <CheckCircle2 color={color} size={17} />;
  }
}

function ToastStack({
  items,
  bottomOffset,
  onDismiss,
}: {
  items: ToastItem[];
  bottomOffset: number;
  onDismiss: (id: number) => void;
}) {
  const insets = useSafeAreaInsets();
  if (items.length === 0) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.region,
        {
          bottom: bottomOffset,
          left: 14 + insets.left,
          right: 14 + insets.right,
        },
      ]}>
      {items.map((item) => {
        const visuals = getToastVisuals(item.tone);
        return (
          <Animated.View
            entering={FadeInDown.duration(220)}
            exiting={FadeOutDown.duration(180)}
            key={item.id}
            layout={LinearTransition.duration(180)}
            style={styles.toastWrap}>
            <Pressable
              accessibilityRole="alert"
              onPress={() => onDismiss(item.id)}
              style={[
                styles.toast,
                {
                  borderColor: visuals.borderColor,
                  borderLeftColor: visuals.accentColor,
                },
              ]}>
              <View
                style={[styles.iconBadge, { backgroundColor: visuals.badgeBg }]}>
                {renderToastIcon(item.tone, visuals.accentColor)}
              </View>
              <View style={styles.copy}>
                <Text
                  numberOfLines={1}
                  style={[styles.title, { color: visuals.titleColor }]}>
                  {item.title}
                </Text>
                <Text numberOfLines={3} style={styles.message}>
                  {item.message}
                </Text>
              </View>
              <Pressable
                accessibilityLabel="Dismiss notification"
                hitSlop={8}
                onPress={() => onDismiss(item.id)}
                style={({ pressed }) => [
                  styles.closeBtn,
                  pressed && styles.closeBtnPressed,
                ]}>
                <X color={Palette.muted} size={14} />
              </Pressable>
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
}

// Internal shared toast state context so `ToastViewport` inside native Modals can render active toasts.
const ToastItemsContext = createContext<ToastItem[]>([]);

/**
 * Mount inside a React Native `<Modal>` so toasts appear cleanly inside that modal
 * above its footer/bottom safe area instead of behind the modal window.
 */
export function ToastViewport({ bottomOffset }: { bottomOffset?: number }) {
  const insets = useSafeAreaInsets();
  const items = useContext(ToastItemsContext);
  const { dismiss } = useToast();
  const keyboardHeight = useKeyboardBottomOffset();

  useEffect(() => registerModalViewport(), []);

  const resolvedBottom =
    bottomOffset !== undefined
      ? Math.max(bottomOffset, keyboardHeight > 0 ? keyboardHeight + 12 : 0)
      : keyboardHeight > 0
        ? keyboardHeight + 12
        : Math.max(insets.bottom, 12) + 12;

  return (
    <ToastStack
      bottomOffset={resolvedBottom}
      items={items}
      onDismiss={dismiss}
    />
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const bottomMenuHeight = useBottomMenuHeight();
  const keyboardHeight = useKeyboardBottomOffset();
  const modalViewports = useSyncExternalStore(
    subscribeModalViewports,
    getModalViewportCountSnapshot,
    getModalViewportCountSnapshot,
  );
  const [items, setItems] = useState<ToastItem[]>([]);
  const seqRef = useRef(0);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const dismiss = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (rawMessage: string, tone: ToastTone = 'success', title?: string) => {
      const message = rawMessage.trim();
      if (!message) return;

      const now = Date.now();
      const id = ++seqRef.current;
      const resolvedTitle = title ?? defaultTitleForTone(tone);

      setItems((current) => {
        const filtered = current.filter(
          (entry) =>
            !(
              entry.message === message &&
              entry.tone === tone &&
              now - entry.createdAt < 1500
            ),
        );
        return [
          ...filtered.slice(-1),
          { id, title: resolvedTitle, message, tone, createdAt: now },
        ];
      });

      const duration = tone === 'error' ? 4500 : 3600;
      const timer = setTimeout(() => {
        dismiss(id);
      }, duration);
      timersRef.current.set(id, timer);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ notify, dismiss }), [dismiss, notify]);

  const baseBottom =
    bottomMenuHeight > 0
      ? bottomMenuHeight + 12
      : Math.max(insets.bottom, 12) + 12;
  const resolvedBottom =
    keyboardHeight > 0 ? Math.max(baseBottom, keyboardHeight + 12) : baseBottom;

  return (
    <ToastContext.Provider value={value}>
      <ToastItemsContext.Provider value={items}>
        {children}
        {modalViewports === 0 ? (
          <ToastStack
            bottomOffset={resolvedBottom}
            items={items}
            onDismiss={dismiss}
          />
        ) : null}
      </ToastItemsContext.Provider>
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
    zIndex: 1200,
    gap: 8,
    alignItems: 'center',
  },
  toastWrap: {
    width: '100%',
    maxWidth: 480,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: Radii.md,
    backgroundColor: Palette.paper,
    paddingHorizontal: 12,
    paddingVertical: 11,
    shadowColor: '#0F2418',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 7,
  },
  iconBadge: {
    width: 30,
    height: 30,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
  },
  message: {
    color: Palette.ink,
    fontSize: 12,
    lineHeight: 16,
  },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  closeBtnPressed: {
    backgroundColor: 'rgba(15, 23, 42, 0.06)',
  },
});
