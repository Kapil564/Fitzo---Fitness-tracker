import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

import { useTheme } from '@/src/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const TABS: { name: string; title: string; icon: IconName; label: string }[] = [
  { name: 'index', title: 'Today', icon: 'footsteps-outline', label: 'Today, daily activity overview' },
  { name: 'week', title: 'Week', icon: 'bar-chart-outline', label: 'Week, weekly distance and activity summary' },
  { name: 'record', title: 'Record', icon: 'radio-button-on-outline', label: 'Record, track a walk, jog, or run' },
  { name: 'map', title: 'Map', icon: 'map-outline', label: 'Map, activity routes and locations' },
];

export default function TabLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
      }}>
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarAccessibilityLabel: tab.label,
            tabBarIcon: ({ focused, size }) => (
              <Ionicons
                name={tab.icon}
                size={size}
                color={focused ? colors.primary : colors.textMuted}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
