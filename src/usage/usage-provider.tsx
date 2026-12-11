import { useIsFocused } from 'expo-router';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { AppState } from 'react-native';

import {
  usageControllerHeartbeat,
  useUsageControllerToday,
} from '../api/generated/endpoints';
import { usePlayer } from '../player/player';
import {
  type Claim,
  createUsageClock,
  type Slot,
  type UsageClock,
} from './usage-clock';

const UsageContext = createContext<UsageClock | null>(null);

/** Owns the app's one usage clock. Goes inside `PlayerProvider`. */
export function UsageProvider({ children }: { children: ReactNode }) {
  const { refetch, data } = useUsageControllerToday({
    // Read again on the moments below, not by itself: a failed read waits for
    // the next of them.
    query: { staleTime: Infinity, refetchOnReconnect: false, retry: false },
  });
  const [clock] = useState(() =>
    createUsageClock({ send: (body) => usageControllerHeartbeat(body) }),
  );

  useEffect(() => clock.onNewDay(() => void refetch()), [clock, refetch]);

  useEffect(() => {
    if (data?.feedLimit) clock.setServer(data.feedLimit);
  }, [clock, data]);

  useEffect(() => {
    clock.setActive(AppState.currentState !== 'background');
    clock.start();
    const subscription = AppState.addEventListener('change', (state) => {
      clock.setActive(state === 'active');
      if (state === 'active') void refetch();
    });
    return () => {
      subscription.remove();
      clock.stop();
    };
  }, [clock, refetch]);

  // What the player is playing, from either surface that started it.
  const { item, status } = usePlayer();
  const playing = status === 'playing' ? item : undefined;
  const audioId = playing?.contentItemId;
  const audioFromFeed = playing?.fromFeed ?? false;
  useEffect(() => {
    clock.claim(
      'audio',
      audioId === undefined
        ? null
        : {
            surface: 'listener',
            contentItemId: audioId,
            fromFeed: audioFromFeed,
          },
    );
  }, [clock, audioId, audioFromFeed]);

  return <UsageContext value={clock}>{children}</UsageContext>;
}

/** The daily limit and today's time against it, in seconds. */
export function useUsage() {
  const clock = useContext(UsageContext);
  if (!clock) throw new Error('useUsage needs a UsageProvider');
  return useSyncExternalStore(clock.subscribe, clock.getSnapshot);
}

// The claim hooks do nothing without a provider, so a spec of one screen need not
// mount the clock.

/** Counts time to `claim` while this is mounted and `claim` is not null. */
export function useUsageClaim(
  slot: Exclude<Slot, 'audio'>,
  claim: Claim | null,
) {
  const clock = useContext(UsageContext);
  const { contentItemId, surface, fromFeed } = claim ?? {};
  useEffect(() => {
    if (!clock) return;
    clock.claim(
      slot,
      contentItemId !== undefined && surface !== undefined
        ? { surface, contentItemId, fromFeed: fromFeed ?? false }
        : null,
    );
    return () => clock.claim(slot, null);
  }, [clock, slot, contentItemId, surface, fromFeed]);
}

/** The Feed tab counts while it is the screen in front. */
export function useFeedUsage() {
  const clock = useContext(UsageContext);
  const focused = useIsFocused();
  useEffect(() => {
    if (!clock) return;
    clock.setFeedFocused(focused);
    return () => clock.setFeedFocused(false);
  }, [clock, focused]);
}
