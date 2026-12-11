import type {
  HeartbeatRequest,
  UsageTodayResponse,
} from '../api/generated/model';
import { localDay } from '../shell/feed-date';

export const TICK_MS = 1000;
export const HEARTBEAT_EVERY_MS = 15_000;
export const MAX_UNSENT_ENDED = 20;

/** What the user is looking at or listening to, when it is an item. */
export type Claim = {
  surface: 'reader' | 'viewer' | 'listener';
  contentItemId: string;
  /** Opened from the Feed tab, not from the Library. */
  fromFeed: boolean;
};

/** In FR-12's order: a reader or a video first, then audio. */
export type Slot = 'reader' | 'viewer' | 'audio';
const SLOTS: Slot[] = ['reader', 'viewer', 'audio'];

export type Usage = {
  limitSec: number | undefined;
  usedSec: number;
  /** The limit pop-up is open: feed and reading time are not counted. */
  popupOpen: boolean;
};

type Target = Claim | { surface: 'feed' };

type Session = {
  clientSessionId: string;
  target: Target;
  startedAt: string;
  localDate: string;
  /** Active time, from timestamps. */
  ms: number;
  /** `ms` at the last heartbeat. */
  beatMs: number;
  /** Whole seconds the server has answered for. */
  acked: number;
};

type Ended = { session: Session; body: HeartbeatRequest };

export type ClockOptions = {
  send: (body: HeartbeatRequest) => Promise<UsageTodayResponse>;
  now?: () => number;
};

const seconds = (s: Session) => Math.floor(s.ms / 1000);
/** The Feed tab and what was opened from it count towards the limit. */
const counts = (s: Session) => s.target.surface === 'feed' || s.target.fromFeed;

function uuid() {
  const hex = () => Math.floor(Math.random() * 16).toString(16);
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) =>
    c === 'x' ? hex() : ((Math.floor(Math.random() * 4) + 8) | 0).toString(16),
  );
}

const sameTarget = (a: Target | undefined, b: Target | undefined) =>
  a?.surface === b?.surface &&
  (a as Claim | undefined)?.contentItemId ===
    (b as Claim | undefined)?.contentItemId;

/**
 * The app's one clock of active time. Each second goes to at most one session.
 * Elapsed time comes from timestamps, so a throttled timer loses nothing.
 */
export function createUsageClock({ send, now = Date.now }: ClockOptions) {
  const claims: Partial<Record<Slot, Claim>> = {};
  let feedFocused = false;
  let active = true;

  let current: Session | undefined;
  let lastAt = now();
  let day = localDay(lastAt);
  let timer: ReturnType<typeof setInterval> | undefined;

  const ended: Ended[] = [];
  let chain: Promise<void> = Promise.resolve();
  let server: { limitSec: number; usedSec: number } | undefined;

  // Screens where the limit pop-up may open: the Feed tab, or an item opened
  // from it.
  const places = new Set<string>();
  let open = false;
  /** Counted seconds at which the pop-up returns after a choice. */
  let remindAt: number | undefined;

  let snapshot: Usage = { limitSec: undefined, usedSec: 0, popupOpen: false };
  const listeners = new Set<() => void>();
  const dayListeners = new Set<() => void>();

  const used = () => {
    if (!server) return 0;
    let total = server.usedSec;
    for (const e of ended) {
      if (counts(e.session)) total += e.body.activeSeconds - e.session.acked;
    }
    if (current && counts(current)) total += seconds(current) - current.acked;
    return total;
  };

  /** Opens the pop-up when it is due, and cancels it when it no longer is. */
  const evaluate = () => {
    const limit = server?.limitSec;
    const total = used();
    if (limit === undefined || total < limit) {
      open = false;
      remindAt = undefined;
    } else if (!open && places.size > 0 && total >= (remindAt ?? 0)) {
      open = true;
    }
  };

  const publish = () => {
    evaluate();
    const limitSec = server?.limitSec;
    const usedSec = used();
    if (
      snapshot.limitSec === limitSec &&
      snapshot.usedSec === usedSec &&
      snapshot.popupOpen === open
    )
      return;
    snapshot = { limitSec, usedSec, popupOpen: open };
    listeners.forEach((l) => l());
  };

  const body = (s: Session, isEnd: boolean): HeartbeatRequest => {
    const t = s.target;
    return {
      clientSessionId: s.clientSessionId,
      surface: t.surface,
      ...(t.surface !== 'feed' && {
        contentItemId: t.contentItemId,
        fromFeed: t.fromFeed,
      }),
      startedAt: s.startedAt,
      activeSeconds: seconds(s),
      ...(isEnd && { ended: true }),
    };
  };

  /** Sends what is waiting, one request at a time. A failure waits for the next. */
  const deliver = (live?: Session) => {
    const liveBody = live && body(live, false);
    chain = chain.then(async () => {
      const answered = (
        s: Session,
        request: HeartbeatRequest,
        r: UsageTodayResponse,
      ) => {
        s.acked = request.activeSeconds;
        server = r.feedLimit;
      };
      for (const e of [...ended]) {
        try {
          answered(e.session, e.body, await send(e.body));
        } catch {
          return;
        }
        ended.splice(ended.indexOf(e), 1);
        publish();
      }
      if (live && liveBody) {
        try {
          answered(live, liveBody, await send(liveBody));
        } catch {
          // The next heartbeat carries the running total.
        }
        publish();
      }
    });
  };

  const finish = () => {
    const s = current;
    current = undefined;
    // Less than a second, never reported: nothing worth a request.
    if (!s || (seconds(s) === 0 && s.beatMs === 0)) return;
    ended.push({ session: s, body: body(s, true) });
    if (ended.length > MAX_UNSENT_ENDED) ended.shift();
    deliver();
  };

  const wanted = (): Target | undefined => {
    // Under the pop-up only audio plays on.
    if (open) return claims.audio;
    if (active) {
      for (const slot of SLOTS) if (claims[slot]) return claims[slot];
      return feedFocused ? { surface: 'feed' } : undefined;
    }
    // In the background only audio counts.
    return claims.audio;
  };

  const begin = (target: Target, at: number) => {
    current = {
      clientSessionId: uuid(),
      target,
      startedAt: new Date(at).toISOString(),
      localDate: localDay(at),
      ms: 0,
      beatMs: 0,
      acked: 0,
    };
  };

  /** Credits the time since the last look to the session that was running. */
  const accrue = (at: number) => {
    if (at < lastAt) at = lastAt;
    if (current && localDay(at) !== current.localDate) {
      // Midnight ends a session; what is left of the span belongs to the next.
      const midnight = new Date(at).setHours(0, 0, 0, 0);
      current.ms += Math.max(midnight - lastAt, 0);
      const target = current.target;
      finish();
      lastAt = midnight;
      begin(target, midnight);
    }
    if (current) current.ms += at - lastAt;
    lastAt = at;
  };

  const update = () => {
    const at = now();
    accrue(at);

    const today = localDay(at);
    if (today !== day) {
      day = today;
      // A new day starts over: the server's answer for it is read again.
      server = undefined;
      open = false;
      remindAt = undefined;
      dayListeners.forEach((l) => l());
    }

    evaluate();
    const target = wanted();
    if (!sameTarget(current?.target, target)) {
      finish();
      if (target) begin(target, at);
    } else if (current && target && 'fromFeed' in target) {
      // The same visit, opened from elsewhere.
      current.target = target;
    }
    if (current && current.ms - current.beatMs >= HEARTBEAT_EVERY_MS) {
      current.beatMs = current.ms;
      deliver(current);
    }
    publish();
  };

  return {
    claim(slot: Slot, claim: Claim | null) {
      if (claim) claims[slot] = claim;
      else delete claims[slot];
      update();
    },
    setFeedFocused(focused: boolean) {
      feedFocused = focused;
      update();
    },
    /** Marks a screen where the limit pop-up may open, while `present`. */
    setPlace(key: string, present: boolean) {
      if (present) places.add(key);
      else places.delete(key);
      update();
    },
    /** A choice on the pop-up: it returns after `sec` more counted seconds. */
    remind(sec: number) {
      if (!open) return;
      open = false;
      remindAt = used() + sec;
      update();
    },
    setActive(isActive: boolean) {
      active = isActive;
      update();
    },
    /** The server's answer to `GET /usage/today`. */
    setServer(limit: UsageTodayResponse['feedLimit']) {
      server = limit;
      publish();
    },
    tick: update,
    start() {
      lastAt = now();
      timer ??= setInterval(update, TICK_MS);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = undefined;
    },
    /** Calls `listener` when the local date moves on. */
    onNewDay(listener: () => void) {
      dayListeners.add(listener);
      return () => void dayListeners.delete(listener);
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
  };
}

export type UsageClock = ReturnType<typeof createUsageClock>;
