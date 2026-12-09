import type { Tabs } from 'expo-router';
import type { ComponentProps, ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme/tokens';
import { CalmIcon, FeedIcon, PulseIcon, TalkIcon } from '../ui/icons';

type TabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>['tabBar']>
>[0];
type Icon = ComponentType<{ color: string; size: number }>;

const icons: Record<string, Icon> = {
  feed: FeedIcon,
  calm: CalmIcon,
  pulse: PulseIcon,
  talk: TalkIcon,
};
const labels = {
  feed: 'tabs.feed',
  calm: 'tabs.calm',
  pulse: 'tabs.pulse',
  talk: 'tabs.talk',
} as const;

/** Feed, Calm and Pulse in a pill, and Talk as its own round button. */
export function TabBar({ state, navigateToTab, insets }: TabBarProps) {
  const { t } = useTranslation();
  const focused = state.routes[state.index]?.name;

  const renderTab = (name: string, round = false) => {
    const key = state.routes.find((r) => r.name === name)?.key ?? name;
    const label = t(labels[name as keyof typeof labels]);
    const Icon = icons[name];
    const active = focused === name;
    return (
      <Pressable
        key={name}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        onPress={() => navigateToTab(key)}
        style={[round ? styles.round : styles.tab, active && styles.active]}
      >
        <Icon
          color={active ? theme.color.icon.active : theme.color.icon.primary}
          size={round ? 24 : 22}
        />
        {!round && <Text style={styles.label}>{label}</Text>}
      </Pressable>
    );
  };

  return (
    <View
      style={[
        styles.bar,
        { paddingBottom: Math.max(insets.bottom, theme.space.xs) },
      ]}
    >
      <View style={styles.pill}>
        {['feed', 'calm', 'pulse'].map((name) => renderTab(name))}
      </View>
      {renderTab('talk', true)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: theme.space.xs,
    paddingHorizontal: theme.space.md,
    paddingTop: theme.space.xs,
    backgroundColor: theme.color.bg.base,
  },
  pill: {
    flex: 1,
    flexDirection: 'row',
    padding: theme.space['2xs'],
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surface,
    borderWidth: 1,
    borderColor: theme.color.action.secondary,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space['2xs'],
    paddingVertical: theme.space.xs,
    borderRadius: theme.radius.full,
  },
  round: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surface,
    borderWidth: 1,
    borderColor: theme.color.action.secondary,
  },
  active: { backgroundColor: theme.color.glass.fillStrong },
  label: { ...theme.type.labelTab, color: theme.color.text.primary },
});
