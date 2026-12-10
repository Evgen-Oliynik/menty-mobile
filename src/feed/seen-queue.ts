import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { feedControllerSeen } from '../api/generated/endpoints';
import type { FeedCard } from '../api/generated/model';
import { findCard, patchCard } from './card-actions';

export const SEEN_SEND_MS = 5000;
/** The API takes no more in one request. */
const SEEN_MAX_IDS = 30;

/**
 * Impressions. Returns the way to queue the cards that were seen; the queue is
 * sent at most every `SEEN_SEND_MS`, and when the app goes to the background.
 */
export function useSeenQueue() {
  const client = useQueryClient();
  const queued = useRef(new Set<string>());
  const sent = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    const ids = [...queued.current].slice(0, SEEN_MAX_IDS);
    if (ids.length === 0) return;
    ids.forEach((id) => {
      queued.current.delete(id);
      sent.current.add(id);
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
          sent.current.delete(id);
          queued.current.add(id);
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
      for (const { contentItemId, state } of cards) {
        if (state !== 'unseen' || sent.current.has(contentItemId)) continue;
        queued.current.add(contentItemId);
      }
      if (queued.current.size > 0) {
        timer.current ??= setTimeout(flush, SEEN_SEND_MS);
      }
    },
    [flush],
  );
}
