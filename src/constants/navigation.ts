import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Platform, StyleSheet } from 'react-native';

import { Palette } from './theme';

export const PORTAL_TAB_SCREEN_OPTIONS: ComponentProps<
  typeof Tabs
>['screenOptions'] = {
  headerShown: false,
  tabBarHideOnKeyboard: true,
  tabBarActiveTintColor: Palette.forest,
  tabBarInactiveTintColor: '#8793A1',
  tabBarStyle: {
    backgroundColor: Palette.glassFill,
    borderTopColor: Palette.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    minHeight: Platform.OS === 'ios' ? 68 : 64,
  },
  tabBarLabelStyle: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: Platform.OS === 'android' ? 6 : 2,
  },
};
