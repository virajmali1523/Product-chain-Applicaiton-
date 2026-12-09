import { BottomTabBar, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { setBottomMenuHeight } from '@/components/ToastProvider';
import { Palette } from '@/constants/theme';

/**
 * Pure-white bottom tab bar wrapped in native SafeAreaView so Android
 * 3-button / gesture navigation bars and iOS home indicators never overlap tabs.
 */
export function PortalTabBar(props: BottomTabBarProps) {
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    return () => {
      setBottomMenuHeight(0);
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => {
      setKeyboardVisible(true);
      setBottomMenuHeight(0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () =>
      setKeyboardVisible(false),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  if (keyboardVisible) {
    return null;
  }

  return (
    <SafeAreaView
      edges={['bottom']}
      onLayout={(event) => {
        setBottomMenuHeight(event.nativeEvent.layout.height);
      }}
      style={styles.shell}>
      <BottomTabBar
        {...props}
        insets={{
          ...props.insets,
          bottom: 0,
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  shell: {
    backgroundColor: Palette.paper,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.border,
  },
});

/** Tab bar render helper for Expo Router `Tabs` `screenOptions.tabBar`. */
export function renderPortalTabBar(props: BottomTabBarProps) {
  return <PortalTabBar {...props} />;
}
