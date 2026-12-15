import { useMeControllerGet } from '../api/generated/endpoints';
import type { MeResponse } from '../api/generated/model';

/** Who this is, from `GET /me`: the one place to ask whether they are anonymous. */
export const useMe = () => useMeControllerGet();

/** What to call a signed-in user: their name, else their email. */
export const nameOf = (me?: MeResponse) =>
  me?.displayName?.trim() || me?.email || undefined;
