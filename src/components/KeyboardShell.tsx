import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ComponentType,
  type ReactNode,
} from 'react';
import {
  Dimensions,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TurboModuleRegistry,
  View,
  type HostInstance,
  type KeyboardEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type RefreshControlProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

interface KeyboardControllerModule {
  KeyboardProvider: ComponentType<{
    children: ReactNode;
    statusBarTranslucent?: boolean;
    navigationBarTranslucent?: boolean;
    preserveEdgeToEdge?: boolean;
  }>;
  KeyboardAwareScrollView: ComponentType<{
    children: ReactNode;
    bottomOffset?: number;
    contentContainerStyle?: StyleProp<ViewStyle>;
    disableScrollOnKeyboardHide?: boolean;
    keyboardDismissMode?: 'none' | 'on-drag' | 'interactive';
    keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
    refreshControl?: React.ReactElement<RefreshControlProps>;
    showsVerticalScrollIndicator?: boolean;
    style?: StyleProp<ViewStyle>;
  }>;
}

function loadKeyboardController(): KeyboardControllerModule | null {
  if (Platform.OS === 'web') return null;
  try {
    const hasNative = TurboModuleRegistry.get('KeyboardController') != null;
    if (!hasNative) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-keyboard-controller') as KeyboardControllerModule;
  } catch {
    return null;
  }
}

const kcModule = loadKeyboardController();

type FocusTarget = HostInstance | number;
type NotifyInputFocusedFn = (target?: FocusTarget | null) => void;
const KeyboardScrollContext = createContext<NotifyInputFocusedFn | null>(null);

/** Hook used by text inputs to notify the enclosing scroll shell on focus changes. */
export function useNotifyInputFocused(): NotifyInputFocusedFn {
  const ctx = useContext(KeyboardScrollContext);
  return useCallback(
    (target?: FocusTarget | null) => {
      ctx?.(target);
    },
    [ctx],
  );
}

/**
 * Wraps the tree in KeyboardProvider when running in a dev/prod build,
 * and falls back gracefully in Expo Go / Web.
 */
export function AppKeyboardProvider({ children }: { children: ReactNode }) {
  if (kcModule) {
    const Provider = kcModule.KeyboardProvider;
    return (
      <Provider
        navigationBarTranslucent
        preserveEdgeToEdge
        statusBarTranslucent>
        {children}
      </Provider>
    );
  }
  return <>{children}</>;
}

interface MeasurableNode {
  measureInWindow?: (
    callback: (x: number, y: number, width: number, height: number) => void,
  ) => void;
}

function FallbackKeyboardAwareScrollView({
  children,
  contentContainerStyle,
  refreshControl,
  bottomOffset = 24,
  style,
}: {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  bottomOffset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const currentScrollYRef = useRef(0);
  const savedScrollYRef = useRef<number | null>(null);
  const didAutoScrollRef = useRef(false);
  const keyboardTopRef = useRef<number | null>(null);
  const focusedTargetRef = useRef<FocusTarget | null>(null);
  const extraSpaceRef = useRef(0);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [extraBottomSpace, setExtraBottomSpace] = useState(0);

  const clearPendingTimer = () => {
    if (pendingTimerRef.current) {
      clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
  };

  const resolveMeasurableTarget = (
    explicitTarget?: FocusTarget | null,
  ): MeasurableNode | null => {
    const candidate =
      explicitTarget ??
      focusedTargetRef.current ??
      TextInput.State.currentlyFocusedInput();
    if (
      candidate &&
      typeof candidate !== 'number' &&
      typeof (candidate as MeasurableNode).measureInWindow === 'function'
    ) {
      return candidate as MeasurableNode;
    }
    const fallback = TextInput.State.currentlyFocusedInput();
    if (
      fallback &&
      typeof (fallback as MeasurableNode).measureInWindow === 'function'
    ) {
      return fallback as MeasurableNode;
    }
    return null;
  };

  const scrollFocusedAboveKeyboard = useCallback(
    (kbTop: number, explicitTarget?: FocusTarget | null) => {
      const svNode = scrollRef.current as unknown as MeasurableNode | null;
      const measurableInitial = resolveMeasurableTarget(explicitTarget);

      if (!svNode?.measureInWindow || !measurableInitial?.measureInWindow) {
        return;
      }

      svNode.measureInWindow((_sx, svY, _sw, svH) => {
        if (svH <= 0) return;

        const svBottom = svY + svH;
        // If Android resize already shrank ScrollView above keyboard/footer,
        // no artificial bottom spacer is needed and svBottom is already safe.
        const layoutResized = svBottom <= kbTop + 4;
        const neededSpace = layoutResized ? 0 : Math.max(0, svBottom - kbTop);

        const runMeasureInputAndScroll = () => {
          const measurable = resolveMeasurableTarget(explicitTarget);
          if (!measurable?.measureInWindow) return;

          measurable.measureInWindow((_fx, fy, _fw, fh) => {
            if (fh <= 0 && fy === 0) return;

            const margin = Math.max(16, bottomOffset);
            const visibleBottom = layoutResized
              ? svBottom - margin
              : kbTop - margin;
            const visibleTop = svY + 12;
            const inputBottom = fy + fh;

            if (inputBottom > visibleBottom) {
              const delta = inputBottom - visibleBottom;
              const targetY = Math.max(0, currentScrollYRef.current + delta);
              didAutoScrollRef.current = true;
              scrollRef.current?.scrollTo({ y: targetY, animated: true });
            } else if (fy < visibleTop) {
              const delta = fy - visibleTop;
              const targetY = Math.max(0, currentScrollYRef.current + delta);
              didAutoScrollRef.current = true;
              scrollRef.current?.scrollTo({ y: targetY, animated: true });
            }
          });
        };

        if (Math.abs(extraSpaceRef.current - neededSpace) > 2) {
          extraSpaceRef.current = neededSpace;
          setExtraBottomSpace(neededSpace);
          requestAnimationFrame(() => {
            requestAnimationFrame(runMeasureInputAndScroll);
          });
        } else {
          runMeasureInputAndScroll();
        }
      });
    },
    [bottomOffset],
  );

  const notifyFocus = useCallback<NotifyInputFocusedFn>(
    (target) => {
      if (target) {
        focusedTargetRef.current = target;
      }
      if (keyboardTopRef.current === null) {
        if (savedScrollYRef.current === null) {
          savedScrollYRef.current = currentScrollYRef.current;
        }
        return;
      }
      const activeKbTop = keyboardTopRef.current;
      clearPendingTimer();
      pendingTimerRef.current = setTimeout(() => {
        scrollFocusedAboveKeyboard(activeKbTop, target);
      }, 60);
    },
    [scrollFocusedAboveKeyboard],
  );

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onKeyboardShow = (event: KeyboardEvent) => {
      const windowHeight = Dimensions.get('window').height;
      const kbHeight = event.endCoordinates?.height ?? 0;
      const kbTop =
        event.endCoordinates?.screenY && event.endCoordinates.screenY > 0
          ? event.endCoordinates.screenY
          : windowHeight - kbHeight;

      if (keyboardTopRef.current === null && savedScrollYRef.current === null) {
        savedScrollYRef.current = currentScrollYRef.current;
      }
      keyboardTopRef.current = kbTop;

      clearPendingTimer();
      pendingTimerRef.current = setTimeout(
        () => {
          scrollFocusedAboveKeyboard(kbTop);
        },
        Platform.OS === 'ios' ? 40 : 80,
      );
    };

    const onKeyboardHide = () => {
      clearPendingTimer();
      keyboardTopRef.current = null;
      focusedTargetRef.current = null;

      const restoreY = savedScrollYRef.current;
      const shouldRestore =
        restoreY !== null &&
        (didAutoScrollRef.current || extraSpaceRef.current > 0);

      savedScrollYRef.current = null;
      didAutoScrollRef.current = false;

      if (extraSpaceRef.current !== 0) {
        extraSpaceRef.current = 0;
        setExtraBottomSpace(0);
      }

      if (shouldRestore && restoreY !== null) {
        const clampedRestoreY = Math.max(0, restoreY);
        requestAnimationFrame(() => {
          pendingTimerRef.current = setTimeout(() => {
            scrollRef.current?.scrollTo({
              y: clampedRestoreY,
              animated: true,
            });
          }, 40);
        });
      }
    };

    const showSub = Keyboard.addListener(showEvent, onKeyboardShow);
    const hideSub = Keyboard.addListener(hideEvent, onKeyboardHide);

    return () => {
      clearPendingTimer();
      showSub.remove();
      hideSub.remove();
    };
  }, [scrollFocusedAboveKeyboard]);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    currentScrollYRef.current = event.nativeEvent.contentOffset.y;
  };

  return (
    <KeyboardScrollContext.Provider value={notifyFocus}>
      <ScrollView
        contentContainerStyle={contentContainerStyle}
        keyboardDismissMode={
          Platform.OS === 'ios' ? 'interactive' : 'on-drag'
        }
        keyboardShouldPersistTaps="handled"
        onScroll={handleScroll}
        ref={scrollRef}
        refreshControl={refreshControl}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        style={[styles.flex, style]}>
        {children}
        {extraBottomSpace > 0 ? (
          <View style={{ height: extraBottomSpace }} />
        ) : null}
      </ScrollView>
    </KeyboardScrollContext.Provider>
  );
}

/**
 * Keyboard-aware scroll container using native KeyboardController when linked,
 * or a measurement-based scroll + restore ScrollView in Expo Go / Web.
 */
export function AppKeyboardAwareScrollView({
  children,
  contentContainerStyle,
  refreshControl,
  bottomOffset = 24,
  style,
}: {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  bottomOffset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  if (kcModule) {
    const AwareScroll = kcModule.KeyboardAwareScrollView;
    return (
      <AwareScroll
        bottomOffset={bottomOffset}
        contentContainerStyle={contentContainerStyle}
        disableScrollOnKeyboardHide={false}
        keyboardDismissMode={
          Platform.OS === 'ios' ? 'interactive' : 'on-drag'
        }
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
        style={[styles.flex, style]}>
        {children}
      </AwareScroll>
    );
  }

  return (
    <FallbackKeyboardAwareScrollView
      bottomOffset={bottomOffset}
      contentContainerStyle={contentContainerStyle}
      refreshControl={refreshControl}
      style={style}>
      {children}
    </FallbackKeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
