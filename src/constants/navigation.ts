import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Platform } from 'react-native';

import { Palette } from './theme';

export const PORTAL_TAB_SCREEN_OPTIONS: ComponentProps<
  typeof Tabs
>['screenOptions'] = {
  headerShown: false,
  tabBarHideOnKeyboard: true,
  tabBarActiveTintColor: Palette.forest,
  tabBarInactiveTintColor: '#8793A1',
  tabBarStyle: {
    backgroundColor: Palette.paper,
    borderTopWidth: 0,
    elevation: 0,
    shadowOpacity: 0,
    height: Platform.OS === 'ios' ? 56 : 60,
    paddingTop: 6,
    paddingBottom: 6,
  },
  tabBarLabelStyle: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 0,
  },
};
