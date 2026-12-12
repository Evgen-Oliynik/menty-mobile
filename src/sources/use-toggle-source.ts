import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import {
  getSourcesControllerListQueryKey,
  getSourcesControllerUpdateMutationKey,
  useSourcesControllerUpdate,
} from '../api/generated/endpoints';
import type { SourcesResponse } from '../api/generated/model';
import { noteSourceChanged } from './sources-change';

/**
 * `PUT /sources/{key}`, optimistic: the switch moves at once, failure puts it back.
 * `onSaved` runs after each successful save.
 */
export function useToggleSource(onSaved?: () => void) {
  const queryClient = useQueryClient();
  const queryKey = getSourcesControllerListQueryKey();
  const [failed, setFailed] = useState(0);
  const { mutate } = useSourcesControllerUpdate({
    mutation: {
      // One at a time, so the server ends on the last tap.
      scope: { id: 'sources' },
      onMutate: async ({ key, data }) => {
        await queryClient.cancelQueries({ queryKey });
        const previous = queryClient
          .getQueryData<SourcesResponse>(queryKey)
          ?.sources.find((source) => source.key === key)?.enabled;
        queryClient.setQueryData<SourcesResponse>(
          queryKey,
          (current) =>
            current && {
              sources: current.sources.map((source) =>
                source.key === key
                  ? { ...source, enabled: data.enabled }
                  : source,
              ),
            },
        );
        return { previous };
      },
      onSuccess: () => {
        // Only a saved switch changes the feed.
        noteSourceChanged(queryClient);
        onSaved?.();
      },
      onError: (_error, { key }, context) => {
        setFailed((n) => n + 1);
        if (context?.previous === undefined) return;
        queryClient.setQueryData<SourcesResponse>(
          queryKey,
          (current) =>
            current && {
              sources: current.sources.map((source) =>
                source.key === key
                  ? { ...source, enabled: context.previous! }
                  : source,
              ),
            },
        );
      },
      onSettled: () => {
        // This one still counts: a refetch now would undo a later tap.
        if (
          queryClient.isMutating({
            mutationKey: getSourcesControllerUpdateMutationKey(),
          }) <= 1
        ) {
          void queryClient.invalidateQueries({ queryKey });
        }
      },
    },
  });
  return {
    toggle: (key: string, enabled: boolean) => {
      mutate({ key, data: { enabled } });
    },
    /** Counts failures: each one is a new message. */
    failed,
  };
}
