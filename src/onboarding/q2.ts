export const MAX_HOURS = 12;
export const DEFAULT_HOURS = 3;

/** FR-11: what a day of `hours` on the phone means. The server maps it the same way. */
export function q2Estimate(hours: number) {
  const [bucket, estimate] =
    hours <= 1
      ? (['under_2h', 0] as const)
      : hours <= 3
        ? (['h2_4', -5] as const)
        : hours <= 5
          ? (['h4_6', -10] as const)
          : (['h6_plus', -15] as const);

  return { bucket, estimate, balanceStart: 70 + estimate };
}
