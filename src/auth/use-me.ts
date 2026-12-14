import { useMeControllerGet } from '../api/generated/endpoints';

/** Who this is, from `GET /me`: the one place to ask whether they are anonymous. */
export const useMe = () => useMeControllerGet();
