import { useQuery } from '@tanstack/react-query';

import { deviceTimeZone } from './device';
import { meControllerGet, meControllerUpdate } from './generated/endpoints';
import { ensureSession } from './http';
import { loadTokens } from './token-store';

/**
 * First launch: signs in anonymously (which sends the time zone). Later
 * launches: tells the API when the device's time zone has changed.
 */
export const bootstrapSession = async (): Promise<true> => {
  if (!(await loadTokens())) {
    await ensureSession();
    return true;
  }
  const me = await meControllerGet();
  const timezone = deviceTimeZone();
  if (me.timezone !== timezone) await meControllerUpdate({ timezone });
  return true;
};

/** Runs `bootstrapSession` once per app launch, however often it is mounted. */
export const useBootstrap = () =>
  useQuery({
    queryKey: ['bootstrap'],
    queryFn: bootstrapSession,
    staleTime: Infinity,
    gcTime: Infinity,
    // The default is three retries: too long to keep the splash up.
    retry: 1,
  });
