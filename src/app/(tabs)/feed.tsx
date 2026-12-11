import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  AppState,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  type feedControllerToday,
  getOnboardingControllerGetQueryKey,
  useFeedControllerToday,
} from '../../api/generated/endpoints';
import { ApiError } from '../../api/http';
import { CollapsedHeader, HeaderActions } from '../../feed/feed-header';
import { FeedList } from '../../feed/feed-list';
import {
  FeedBuilding,
  FeedEmpty,
  FeedError,
  StateCard,
} from '../../feed/feed-states';
import { timeUntil, useMinuteClock } from '../../shell/countdown';
import { formatFeedDate, localDay } from '../../shell/feed-date';
import { clearFeedNotice, useFeedNotice } from '../../sources/sources-change';
import { Snackbar } from '../../ui/snackbar';
import { useFeedUsage } from '../../usage/usage-provider';
import { theme } from '../../theme/tokens';
import { ClockIcon } from '../../ui/icons';
import { Screen } from '../../ui/screen';

const notOnboarded = (error: unknown) =>
  error instanceof ApiError && error.code === 'onboarding_required';

type Feed = Awaited<ReturnType<typeof feedControllerToday>>;

/** When the next feed is due, unless one is being built right now. */
const nextDelivery = (feed: Feed) => {
  if (feed.status === 'waiting') return feed.deliversAt;
  if (feed.status === 'ready') return feed.nextDeliversAt;
  return undefined;
};

/** Whether the day moved on, or a delivery passed, since `feed` was fetched. */
function isOutdated(feed: Feed, now: number) {
  // A feed being built is polled already.
  if (feed.status === 'building') return false;
  return (
    feed.localDate !== localDay(now) || Date.parse(nextDelivery(feed)!) <= now
  );
}

/** After a change in Sources: said once, when the Feed is back in view. */
function SourcesNotice() {
  const { t } = useTranslation();
  const notice = useFeedNotice();
  const focused = useIsFocused();
  if (!notice || !focused) return null;
  return (
    <Snackbar message={t('feed.sourcesChanged')} onDismiss={clearFeedNotice} />
  );
}

export default function FeedTab() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const now = useMinuteClock();
  useFeedUsage();
  const { data, error, isError, isFetching, refetch } = useFeedControllerToday({
    // Retrying cannot change a `403`.
    query: {
      retry: (count, e) => !notOnboarded(e) && count < 3,
      refetchInterval: ({ state }) =>
        state.data?.status === 'building'
          ? state.data.retryAfterSec * 1000
          : false,
    },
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

  // The moment the next feed is due, it is asked for.
  const deadline = data && nextDelivery(data);
  const due = deadline !== undefined && Date.parse(deadline) <= now;
  useEffect(() => {
    if (due) void refetch();
  }, [due, refetch]);

  // The clock does not run in the background: a return to the app looks again.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && data && isOutdated(data, Date.now())) {
        void refetch();
      }
    });
    return () => subscription.remove();
  }, [data, refetch]);

  const localDate =
    data && data.status !== 'building' ? data.localDate : localDay(now);

  const header = (
    <View style={styles.header}>
      <Text style={styles.date}>{formatFeedDate(localDate)}</Text>
      <HeaderActions />
    </View>
  );

  if (data?.status === 'ready' && data.items.length > 0) {
    return (
      <Screen edges={['top']}>
        <FeedList
          header={header}
          collapsedHeader={<CollapsedHeader localDate={localDate} />}
          items={data.items}
          nextDeliversAt={data.nextDeliversAt}
        />
        <SourcesNotice />
      </Screen>
    );
  }

  let body = (
    <ActivityIndicator
      color={theme.color.action.primary}
      style={styles.spinner}
    />
  );
  if (data?.status === 'waiting') {
    const { hours, minutes } = timeUntil(data.deliversAt, now);
    body = (
      <StateCard style={styles.alone}>
        <View style={styles.pill}>
          <ClockIcon color={theme.color.icon.primary} size={14} />
          <Text style={styles.pillLabel}>
            {t('feed.arrivesIn', { hours, minutes })}
          </Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          {t('feed.arrives', { time: data.deliveryTime })}
        </Text>
        <Text style={styles.body}>{t('feed.nothing')}</Text>
      </StateCard>
    );
  } else if (data?.status === 'building') {
    body = <FeedBuilding />;
  } else if (data?.status === 'ready') {
    body = <FeedEmpty deliveryTime={data.deliveryTime} />;
  } else if (isError && !isFetching && !sentBack) {
    body = <FeedError onRetry={() => void refetch()} />;
  }

  return (
    <Screen edges={['top']}>
      {header}
      {body}
      <SourcesNotice />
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
  spinner: { marginTop: theme.space.xl },
  alone: { marginTop: theme.space.xl },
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
