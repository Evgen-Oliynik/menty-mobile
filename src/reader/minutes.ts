/** A length as the Reader names it: whole minutes, never none. */
export const minutes = (lengthSec: number) =>
  Math.max(1, Math.round(lengthSec / 60));
