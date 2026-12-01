import { Tabs } from 'expo-router';
import { Activity, FlaskConical, Grid2X2 } from 'lucide-react-native';

import { PortalTabBar } from '@/components/PortalTabBar';
import { PORTAL_TAB_SCREEN_OPTIONS } from '@/constants/navigation';

export default function LabTabsLayout() {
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
        name="requests"
        options={{
          title: 'Requests',
          tabBarIcon: ({ color, size }) => (
            <FlaskConical color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarIcon: ({ color, size }) => <Activity color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
