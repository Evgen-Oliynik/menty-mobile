import { useState } from 'react';

import { useFeedControllerToday } from '../api/generated/endpoints';
import { ApiError } from '../api/http';
import { useCardActions } from './card-actions';

/** Mark as done on the screen of one item, for the Reader and the players. */
export function useTodayDone(contentItemId: string) {
  // The Feed's card for this item, if it is in today's feed.
  const today = useFeedControllerToday({ query: { staleTime: Infinity } });
  const card =
    today.data?.status === 'ready'
      ? today.data.items.find((item) => item.contentItemId === contentItemId)
      : undefined;
  // The server said it is not in today's feed, whatever the cache holds.
  const [gone, setGone] = useState(false);
  // Counts the failures, to give each message its own time.
  const [failure, setFailure] = useState(0);
  const act = useCardActions({
    onError: (error) => {
      if (error instanceof ApiError && error.statusCode === 404) setGone(true);
      else setFailure((count) => count + 1);
    },
  });

  return {
    card,
    done: card?.state === 'done',
    /** Missing when the item is not in today's feed: there is nothing to mark. */
    toggle:
      card && !gone
        ? () => act(card, 'done', card.state !== 'done')
        : undefined,
    failure,
    dismissFailure: () => setFailure(0),
  };
}
