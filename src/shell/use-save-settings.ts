import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import {
  getFeedControllerTodayQueryKey,
  getSettingsControllerGetQueryKey,
  getSettingsControllerUpdateMutationKey,
  getUsageControllerTodayQueryKey,
  useSettingsControllerUpdate,
} from '../api/generated/endpoints';
import type {
  SettingsResponse,
  UpdateSettingsRequest,
} from '../api/generated/model';

/** `PATCH /settings`, optimistic: the cache changes first, failure restores it. */
export function useSaveSettings() {
  const queryClient = useQueryClient();
  const queryKey = getSettingsControllerGetQueryKey();
  const mutationKey = getSettingsControllerUpdateMutationKey();
  const [failed, setFailed] = useState(false);
  const { mutate } = useSettingsControllerUpdate({
    mutation: {
      // One at a time, so the server ends on the last choice.
      scope: { id: 'settings' },
      onMutate: async ({ data }) => {
        setFailed(false);
        await queryClient.cancelQueries({ queryKey });
        const previous = queryClient.getQueryData<SettingsResponse>(queryKey);
        queryClient.setQueryData<SettingsResponse>(
          queryKey,
          (current) => current && { ...current, ...data },
        );
        return { previous };
      },
      onError: (_error, _vars, context) => {
        setFailed(true);
        if (context?.previous)
          queryClient.setQueryData(queryKey, context.previous);
      },
      onSettled: (_data, _error, { data }) => {
        // This one still counts: a refetch now would undo a later choice.
        if (queryClient.isMutating({ mutationKey }) <= 1) {
          void queryClient.invalidateQueries({ queryKey });
        }
        // The daily limit follows the feed length.
        if (data.feedMinutes !== undefined) {
          void queryClient.invalidateQueries({
            queryKey: getUsageControllerTodayQueryKey(),
          });
        }
        // The waiting card shows the delivery time. The text size is not in it.
        if (data.readerTextScale === undefined) {
          void queryClient.invalidateQueries({
            queryKey: getFeedControllerTodayQueryKey(),
          });
        }
      },
    },
  });
  return {
    save: (data: UpdateSettingsRequest) => mutate({ data }),
    failed,
  };
}
