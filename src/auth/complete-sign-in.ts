import type { QueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';

import { getMeControllerGetQueryKey } from '../api/generated/endpoints';
import type { SignInResponse } from '../api/generated/model';
import { notifySessionReplaced } from '../api/http';
import { saveTokens } from '../api/token-store';

/**
 * What every sign-in does with its answer. `onDone` runs only when the user
 * stayed the same; after a switch the app starts again at the gate.
 */
export const completeSignIn = async (
  response: SignInResponse,
  queryClient: QueryClient,
  onDone: () => void,
): Promise<void> => {
  await saveTokens(response);
  if (!response.switched) {
    void queryClient.invalidateQueries({
      queryKey: getMeControllerGetQueryKey(),
    });
    onDone();
    return;
  }
  // Another user: nothing cached, playing or counted, and no screen underneath,
  // may carry over. The listeners reset the player and the queries.
  notifySessionReplaced();
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
};
