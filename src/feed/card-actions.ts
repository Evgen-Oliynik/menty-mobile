import { type QueryClient, useQueryClient } from '@tanstack/react-query';

import {
  feedControllerHide,
  feedControllerMarkDone,
  feedControllerSave,
  type feedControllerToday,
  feedControllerUnhide,
  feedControllerUnmarkDone,
  feedControllerUnsave,
  getFeedControllerTodayQueryKey,
  getLibraryControllerListQueryKey,
} from '../api/generated/endpoints';
import type { FeedCard } from '../api/generated/model';

type Feed = Awaited<ReturnType<typeof feedControllerToday>>;

export type CardFlag = 'done' | 'saved' | 'hidden';

const requests = {
  done: { on: feedControllerMarkDone, off: feedControllerUnmarkDone },
  saved: { on: feedControllerSave, off: feedControllerUnsave },
  hidden: { on: feedControllerHide, off: feedControllerUnhide },
};

/** What the server will do to `card`, as far as the app can tell. */
function expected(card: FeedCard, flag: CardFlag, on: boolean) {
  if (flag === 'saved') return { saved: on };
  if (flag === 'done') return { state: on ? 'done' : 'seen' } as const;
  if (on) return { state: 'hidden' } as const;
  // Undo, with the card as it was before it was hidden.
  return { state: card.state === 'done' ? 'done' : 'seen' } as const;
}

export const findCard = (client: QueryClient, contentItemId: string) => {
  const feed = client.getQueryData<Feed>(getFeedControllerTodayQueryKey());
  if (feed?.status !== 'ready') return undefined;
  return feed.items.find((card) => card.contentItemId === contentItemId);
};

/** Changes one card of the cached feed. */
export const patchCard = (
  client: QueryClient,
  contentItemId: string,
  patch: Partial<FeedCard>,
) =>
  client.setQueryData<Feed>(getFeedControllerTodayQueryKey(), (feed) =>
    feed?.status === 'ready'
      ? {
          ...feed,
          items: feed.items.map((card) =>
            card.contentItemId === contentItemId ? { ...card, ...patch } : card,
          ),
        }
      : feed,
  );

type Callbacks = {
  /** Just before a card leaves the list or comes back to it. */
  onListChange?: () => void;
  onError: (error: Error) => void;
};

// Each card with requests under way, as the server last had it. One map for the
// Feed and the Reader, which act on the same cards.
const confirmedCards = new WeakMap<QueryClient, Map<string, FeedCard>>();

/**
 * Done, Save and Not for me. The cached feed changes at once; a card's
 * requests run one at a time, and once the last has ended the card is what the
 * server last returned, or what it was before a request that failed.
 */
export function useCardActions({ onListChange, onError }: Callbacks) {
  const client = useQueryClient();
  let cards = confirmedCards.get(client);
  if (!cards) confirmedCards.set(client, (cards = new Map()));
  const confirmed = cards;

  return (card: FeedCard, flag: CardFlag, on: boolean) => {
    const id = card.contentItemId;
    const mutationKey = ['card-action', id];
    const mutation = client.getMutationCache().build(client, {
      mutationKey,
      scope: { id: `card-action-${id}` },
      mutationFn: () => requests[flag][on ? 'on' : 'off'](id),
      onMutate: async () => {
        const queryKey = getFeedControllerTodayQueryKey();
        // A refetch under way would bring the old card back.
        await client.cancelQueries({ queryKey });
        const current = findCard(client, id);
        if (current && !confirmed.has(id)) {
          confirmed.set(id, current);
        }
        if (flag === 'hidden') onListChange?.();
        patchCard(client, id, expected(card, flag, on));
      },
      onSuccess: (server: FeedCard) => {
        confirmed.set(id, server);
      },
      onError,
      onSettled: () => {
        // This one still counts: more means a later request has its say.
        if (flag === 'saved') {
          void client.invalidateQueries({
            queryKey: getLibraryControllerListQueryKey(),
          });
        }
        if (client.isMutating({ mutationKey, exact: true }) > 1) return;
        const last = confirmed.get(id);
        confirmed.delete(id);
        if (last) patchCard(client, id, last);
      },
    });
    // `onError` has dealt with a failure.
    mutation.execute(undefined).catch(() => {});
  };
}
