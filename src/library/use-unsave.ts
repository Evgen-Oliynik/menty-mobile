import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';

import {
  getLibraryControllerListQueryKey,
  libraryControllerSave,
  libraryControllerUnsave,
} from '../api/generated/endpoints';
import type { LibraryItem, LibraryResponse } from '../api/generated/model';
import { patchCard } from '../feed/card-actions';

type Callbacks = { onError: () => void };

/**
 * Unsave and undo from the Library. The cached Library and the cached feed's
 * card change at once; a failure puts both back. Requests run one at a time,
 * so the server ends on the last tap.
 */
export function useUnsave({ onError }: Callbacks) {
  const client = useQueryClient();
  const queryKey = getLibraryControllerListQueryKey();
  const chain = useRef<Promise<unknown>>(Promise.resolve());

  const setItems = (change: (items: LibraryItem[]) => LibraryItem[]) =>
    client.setQueryData<LibraryResponse>(
      queryKey,
      (current) => current && { items: change(current.items) },
    );
  const remove = (item: LibraryItem) => {
    setItems((items) =>
      items.filter((one) => one.contentItemId !== item.contentItemId),
    );
    patchCard(client, item.contentItemId, { saved: false });
  };
  const restore = (item: LibraryItem) => {
    setItems((items) =>
      items.some((one) => one.contentItemId === item.contentItemId)
        ? items
        : [...items, item].sort((a, b) => b.savedAt.localeCompare(a.savedAt)),
    );
    patchCard(client, item.contentItemId, { saved: true });
  };

  const run = (request: () => Promise<void>, undoLocal: () => void) => {
    const next = chain.current.then(async () => {
      try {
        await request();
      } catch {
        undoLocal();
        onError();
      }
      // The last request to end brings the server's own order.
      if (chain.current === next) {
        void client.invalidateQueries({ queryKey });
      }
    });
    chain.current = next;
  };

  return {
    unsave: (item: LibraryItem) => {
      void client.cancelQueries({ queryKey });
      remove(item);
      run(
        () => libraryControllerUnsave(item.contentItemId),
        () => restore(item),
      );
    },
    undo: (item: LibraryItem) => {
      void client.cancelQueries({ queryKey });
      restore(item);
      run(
        () => libraryControllerSave(item.contentItemId),
        () => remove(item),
      );
    },
  };
}
