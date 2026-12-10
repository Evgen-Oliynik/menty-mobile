import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';

import { feedControllerSeen } from '../api/generated/endpoints';
import type { FeedCard } from '../api/generated/model';
import { findCard, patchCard } from './card-actions';

export const SEEN_SEND_MS = 5000;
/** The API takes no more in one request. */
const SEEN_MAX_IDS = 30;

type Queue = {
  queued: Set<string>;
  sent: Set<string>;
  timer?: ReturnType<typeof setTimeout>;
};

// One queue for every screen that sees cards.
const queues = new WeakMap<QueryClient, Queue>();

const queueOf = (client: QueryClient) => {
  let queue = queues.get(client);
  if (!queue) {
    queue = { queued: new Set(), sent: new Set() };
    queues.set(client, queue);
  }
  return queue;
};

/**
 * Impressions. Returns the way to queue the cards that were seen; the queue is
 * sent at most every `SEEN_SEND_MS`, and when the app goes to the background.
 */
export function useSeenQueue() {
  const client = useQueryClient();

  const flush = useCallback(() => {
    const queue = queueOf(client);
    clearTimeout(queue.timer);
    queue.timer = undefined;
    const ids = [...queue.queued].slice(0, SEEN_MAX_IDS);
    if (ids.length === 0) return;
    ids.forEach((id) => {
      queue.queued.delete(id);
      queue.sent.add(id);
    });
    feedControllerSeen({ contentItemIds: ids }).then(
      () => {
        for (const id of ids) {
          // Done or hidden in the meantime stays so.
          if (findCard(client, id)?.state === 'unseen') {
            patchCard(client, id, { state: 'seen' });
          }
        }
      },
      // Best effort: they go with the next send.
      () => {
        ids.forEach((id) => {
          queue.sent.delete(id);
          queue.queued.add(id);
        });
      },
    );
  }, [client]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') flush();
    });
    return () => {
      subscription.remove();
      flush();
    };
  }, [flush]);

  return useCallback(
    (cards: FeedCard[]) => {
      const queue = queueOf(client);
      for (const { contentItemId, state } of cards) {
        if (state !== 'unseen' || queue.sent.has(contentItemId)) continue;
        queue.queued.add(contentItemId);
      }
      if (queue.queued.size > 0) {
        queue.timer ??= setTimeout(flush, SEEN_SEND_MS);
      }
    },
    [client, flush],
  );
}
