import { useEffect, useState } from 'react';

/** The clock, ticking once a minute. */
export function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** Whole hours and minutes until `deadline`, rounded up, never negative. */
export function timeUntil(deadline: string, now: number) {
  const minutes = Math.max(
    0,
    Math.ceil((new Date(deadline).getTime() - now) / 60_000),
  );
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}
