import type { ReactNode } from 'react';
import {
  Platform,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  SafeAreaProvider,
  SafeAreaView,
  type Edge,
} from 'react-native-safe-area-context';

import { AppKeyboardProvider } from '@/components/KeyboardShell';
import { Palette } from '@/constants/theme';

export interface ModalSafeViewProps {
  children: ReactNode;
  /**
   * True for iOS `presentationStyle="pageSheet"` modals where UIKit already
   * positions the sheet below the status bar (avoids double top padding).
   */
  pageSheet?: boolean;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
  backgroundColor?: string;
}

/**
 * Isolated SafeAreaProvider + SafeAreaView for React Native `<Modal>` windows
 * so modal sheets and dialogs measure their own insets across iOS, Android edge-to-edge, and web.
 */
export function ModalSafeView({
  children,
  pageSheet = true,
  edges,
  style,
  backgroundColor = Palette.paper,
}: ModalSafeViewProps) {
  const defaultEdges: Edge[] =
    pageSheet && Platform.OS === 'ios'
      ? ['right', 'bottom', 'left']
      : ['top', 'right', 'bottom', 'left'];

  return (
    <SafeAreaProvider style={styles.provider}>
      <AppKeyboardProvider>
        <SafeAreaView
          edges={edges ?? defaultEdges}
          style={[styles.safe, { backgroundColor }, style]}>
          {children}
        </SafeAreaView>
      </AppKeyboardProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  provider: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
});
