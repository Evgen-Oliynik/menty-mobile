import { Tabs } from 'expo-router';

import { TabBar } from '../../shell/tab-bar';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="feed" />
      <Tabs.Screen name="calm" />
      <Tabs.Screen name="pulse" />
      <Tabs.Screen name="talk" />
    </Tabs>
  );
}
