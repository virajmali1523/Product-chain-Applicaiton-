import { Tabs } from 'expo-router';
import {
  Boxes,
  Factory,
  Grid2X2,
  PackageSearch,
  QrCode,
} from 'lucide-react-native';

import { PortalTabBar } from '@/components/PortalTabBar';
import { PORTAL_TAB_SCREEN_OPTIONS } from '@/constants/navigation';

export default function FactoryTabsLayout() {
  return (
    <Tabs
      screenOptions={PORTAL_TAB_SCREEN_OPTIONS}
      tabBar={(props) => <PortalTabBar {...props} />}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <Grid2X2 color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="incoming"
        options={{
          title: 'Incoming',
          tabBarIcon: ({ color, size }) => (
            <PackageSearch color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="inventory"
        options={{
          title: 'Inventory',
          tabBarIcon: ({ color, size }) => <Boxes color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="manufacturing"
        options={{
          title: 'Produce',
          tabBarIcon: ({ color, size }) => <Factory color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="products"
        options={{
          title: 'Products',
          tabBarIcon: ({ color, size }) => <QrCode color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
