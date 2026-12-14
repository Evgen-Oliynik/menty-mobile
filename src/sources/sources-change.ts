import type { QueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

import { getFeedControllerTodayQueryKey } from '../api/generated/endpoints';

/** The feed is built in the background: it is looked at again this long after the last change. */
export const FEED_REFETCH_MS = 2 * 60_000;

let timer: ReturnType<typeof setTimeout> | undefined;
let notice = false;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

/**
 * A source or a quiz answer changed: the feed refetches 2 minutes after the
 * last change.
 */
export function noteFeedChanged(queryClient: QueryClient) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    timer = undefined;
    void queryClient.invalidateQueries({
      queryKey: getFeedControllerTodayQueryKey(),
    });
  }, FEED_REFETCH_MS);
}

/** The changes are made: the Feed tells the user once. */
export function raiseFeedNotice() {
  notice = true;
  emit();
}

export function clearFeedNotice() {
  notice = false;
  emit();
}

export function useFeedNotice() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => notice,
  );
}

/** For specs: forget everything. */
export function resetSourcesChange() {
  clearTimeout(timer);
  timer = undefined;
  notice = false;
}
