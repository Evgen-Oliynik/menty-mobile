import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  StyleSheet,
  Text,
  type TextStyle,
  View,
} from 'react-native';

import { Avatar } from '../shell/avatar';
import { formatShortFeedDate } from '../shell/feed-date';
import { theme } from '../theme/tokens';
import { BellIcon } from '../ui/icons';
import { useMinutesLeft } from '../usage/usage-provider';

/** "{n} min left", or "Time's up"; nothing until the limit is known. */
export function MinutesLeft({ style }: { style?: TextStyle }) {
  const { t } = useTranslation();
  const left = useMinutesLeft();
  if (left === undefined) return null;
  return (
    <Text style={[styles.left, style]}>
      {left === 0 ? t('feed.timesUp') : t('feed.minutesLeft', { n: left })}
    </Text>
  );
}

/** The bell and the avatar. */
export function HeaderActions() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <View style={styles.actions}>
      {/* No action yet. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('feed.notifications')}
        hitSlop={theme.space.xs}
      >
        <BellIcon color={theme.color.icon.primary} size={22} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('feed.settings')}
        hitSlop={theme.space.xs}
        onPress={() => router.push('/settings')}
      >
        <Avatar />
      </Pressable>
    </View>
  );
}

/** What is left of the header once the feed has scrolled. */
export function CollapsedHeader({ localDate }: { localDate: string }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.date}>{formatShortFeedDate(localDate)}</Text>
      <MinutesLeft />
      <HeaderActions />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.space.xs,
    paddingLeft: theme.space.md,
    paddingRight: theme.space.xs,
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.color.action.secondary,
    backgroundColor: theme.color.bg.surface,
  },
  left: { ...theme.type.labelS, color: theme.color.text.secondary },
  date: { ...theme.type.labelS, color: theme.color.text.secondary },
});
