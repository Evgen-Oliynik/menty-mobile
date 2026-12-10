import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  getOnboardingControllerGetQueryKey,
  useFeedControllerToday,
} from '../../api/generated/endpoints';
import { ApiError } from '../../api/http';
import { FeedList } from '../../feed/feed-list';
import { Avatar } from '../../shell/avatar';
import { timeUntil, useMinuteClock } from '../../shell/countdown';
import { formatFeedDate } from '../../shell/feed-date';
import { theme } from '../../theme/tokens';
import { Button } from '../../ui/button';
import { BellIcon, ClockIcon } from '../../ui/icons';
import { Screen } from '../../ui/screen';

const notOnboarded = (error: unknown) =>
  error instanceof ApiError && error.code === 'onboarding_required';

export default function FeedTab() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const now = useMinuteClock();
  const { data, error, isError, isFetching, refetch } = useFeedControllerToday({
    // Retrying cannot change a `403`.
    query: { retry: (count, e) => !notOnboarded(e) && count < 3 },
  });

  // The server forgot the onboarding (a reset): the gate asks it again.
  const sentBack = notOnboarded(error);
  useEffect(() => {
    if (!sentBack) return;
    queryClient.removeQueries({
      queryKey: getOnboardingControllerGetQueryKey(),
    });
    router.replace('/');
  }, [sentBack, queryClient, router]);

  // The moment it arrives, the feed is asked again.
  const waiting = data?.status === 'waiting' ? data : undefined;
  const arrived =
    waiting !== undefined && new Date(waiting.deliversAt).getTime() <= now;
  useEffect(() => {
    if (arrived) void refetch();
  }, [arrived, refetch]);

  const { hours, minutes } = waiting
    ? timeUntil(waiting.deliversAt, now)
    : { hours: 0, minutes: 0 };
  const date = formatFeedDate(
    data && data.status !== 'building'
      ? data.localDate
      : new Date(now).toISOString().slice(0, 10),
  );

  const header = (
    <View style={styles.header}>
      <Text style={styles.date}>{date}</Text>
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
    </View>
  );

  if (data?.status === 'ready') {
    return (
      <Screen edges={['top']}>
        <FeedList header={header} items={data.items} />
      </Screen>
    );
  }

  return (
    <Screen edges={['top']}>
      {header}

      <View style={styles.card}>
        {waiting ? (
          <>
            <View style={styles.pill}>
              <ClockIcon color={theme.color.icon.primary} size={14} />
              <Text style={styles.pillLabel}>
                {t('feed.arrivesIn', { hours, minutes })}
              </Text>
            </View>
            <Text accessibilityRole="header" style={styles.title}>
              {t('feed.arrives', { time: waiting.deliveryTime })}
            </Text>
            <Text style={styles.body}>{t('feed.nothing')}</Text>
          </>
        ) : isError && !isFetching && !sentBack ? (
          <>
            <Text accessibilityRole="alert" style={styles.body}>
              {t('feed.loadError')}
            </Text>
            <Button
              variant="secondary"
              label={t('feed.retry')}
              onPress={() => void refetch()}
            />
          </>
        ) : (
          <ActivityIndicator color={theme.color.action.primary} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.space.sm,
  },
  date: { ...theme.type.bodyM, color: theme.color.text.primary },
  actions: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md },
  card: {
    gap: theme.space.md,
    marginTop: theme.space.xl,
    padding: theme.space.xl,
    borderRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surface,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: theme.space.xs,
    paddingHorizontal: theme.space.sm,
    paddingVertical: theme.space['2xs'],
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surfaceRaised,
  },
  pillLabel: { ...theme.type.labelS, color: theme.color.text.primary },
  title: { ...theme.type.displayTitle, color: theme.color.text.primary },
  body: { ...theme.type.bodyM, color: theme.color.text.secondary },
});
