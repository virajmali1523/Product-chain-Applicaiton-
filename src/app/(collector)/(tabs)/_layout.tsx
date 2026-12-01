import { Tabs } from 'expo-router';
import { Boxes, ClipboardList, Grid2X2, Truck } from 'lucide-react-native';

import { PortalTabBar } from '@/components/PortalTabBar';
import { PORTAL_TAB_SCREEN_OPTIONS } from '@/constants/navigation';

export default function CollectorTabsLayout() {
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
            <ClipboardList color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="batches"
        options={{
          title: 'Batches',
          tabBarIcon: ({ color, size }) => <Boxes color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="factory-transfers"
        options={{
          title: 'To Factory',
          tabBarIcon: ({ color, size }) => <Truck color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
