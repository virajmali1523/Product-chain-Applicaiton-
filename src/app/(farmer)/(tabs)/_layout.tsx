import { Tabs } from 'expo-router';
import { Boxes, Grid2X2, Truck } from 'lucide-react-native';

import { PORTAL_TAB_SCREEN_OPTIONS } from '@/constants/navigation';

export default function FarmerTabsLayout() {
  return (
    <Tabs screenOptions={PORTAL_TAB_SCREEN_OPTIONS}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <Grid2X2 color={color} size={size} />,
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
        name="transfers"
        options={{
          title: 'Transfers',
          tabBarIcon: ({ color, size }) => <Truck color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
