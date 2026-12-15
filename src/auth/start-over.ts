import type { QueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';

import { authControllerSignOut } from '../api/generated/endpoints';
import { ensureSession } from '../api/http';
import { clearTokens } from '../api/token-store';

/**
 * Leaves the account: nothing of its user stays on this phone, which becomes a
 * new anonymous one on the intro. `resetPlayer` drops what is playing.
 */
export const startOver = async (
  queryClient: QueryClient,
  resetPlayer: () => void,
): Promise<void> => {
  resetPlayer();
  await clearTokens();
  // Offline the app still starts over: the next request signs in by itself.
  await ensureSession().catch(() => {});
  queryClient.clear();
  if (router.canDismiss()) router.dismissAll();
  router.replace('/intro');
};

/** Ends the session on the server, then starts over, whatever it answered. */
export const signOut = async (
  queryClient: QueryClient,
  resetPlayer: () => void,
): Promise<void> => {
  await authControllerSignOut().catch(() => {});
  await startOver(queryClient, resetPlayer);
};
