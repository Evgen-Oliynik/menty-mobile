import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AppState } from 'react-native';

import type { HeartbeatRequest } from '../api/generated/model';
import { http } from '../api/http';
import { I18nextProvider } from 'react-i18next';
import { i18n } from '../i18n';
import { PlayerProvider } from '../player/player';
import {
  type Claim,
  createUsageClock,
  MAX_UNSENT_ENDED,
  type UsageClock,
} from './usage-clock';
import { UsageProvider, useUsage } from './usage-provider';

jest.mock('expo-audio');
jest.mock('expo-router', () => ({ useIsFocused: () => true }));
jest.mock('../api/http', () => ({
  ...jest.requireActual('../api/http'),
  http: jest.fn(),
}));

const read: Claim = { surface: 'reader', contentItemId: 'r', fromFeed: true };
const video: Claim = { surface: 'viewer', contentItemId: 'v', fromFeed: true };
const audio: Claim = {
  surface: 'listener',
  contentItemId: 'a',
  fromFeed: true,
};
const saved: Claim = { surface: 'reader', contentItemId: 's', fromFeed: false };

/** The fake server: what it has counted, and whether it answers. */
let totals: Map<string, number>;
let counted: Set<string>;
let down: boolean;
/** What the server counted before the test began. */
let base = 0;
let sent: HeartbeatRequest[];
let clock: UsageClock;

const answer = () => ({
  localDate: '2026-10-16',
  feedLimit: {
    limitSec: 600,
    usedSec:
      base + [...counted].reduce((n, id) => n + (totals.get(id) ?? 0), 0),
  },
});

async function fakeSend(body: HeartbeatRequest) {
  sent.push(body);
  if (down) throw new Error('offline');
  totals.set(body.clientSessionId, body.activeSeconds);
  if (body.surface === 'feed' || body.fromFeed)
    counted.add(body.clientSessionId);
  return answer();
}

const pass = (sec: number) =>
  act(() => jest.advanceTimersByTimeAsync(sec * 1000));
const surfaces = () => sent.map((b) => `${b.surface}:${b.activeSeconds}`);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 9, 16, 12, 0, 0) });
  jest.clearAllMocks();
  totals = new Map();
  counted = new Set();
  down = false;
  base = 0;
  sent = [];
  clock = createUsageClock({ send: fakeSend });
  clock.start();
});
afterEach(() => clock.stop());

describe('priority', () => {
  it('counts the focused feed tab alone', async () => {
    clock.setFeedFocused(true);
    await pass(15);

    expect(surfaces()).toEqual(['feed:15']);
    expect(sent[0].contentItemId).toBeUndefined();
  });

  it('gives a second to audio rather than to the feed', async () => {
    clock.setFeedFocused(true);
    await pass(3);
    clock.claim('audio', audio);
    await pass(15);

    expect(surfaces()).toEqual(['feed:3', 'listener:15']);
  });

  it('gives a second to an open reader before playing audio', async () => {
    clock.setFeedFocused(true);
    clock.claim('audio', audio);
    clock.claim('reader', read);
    await pass(15);

    expect(surfaces()).toEqual(['reader:15']);
    clock.claim('reader', null);
    await pass(15);
    // The second reader:15 is its closing heartbeat.
    expect(surfaces()).toEqual(['reader:15', 'reader:15', 'listener:15']);
  });

  it('gives a second to a playing video before audio', async () => {
    clock.claim('audio', audio);
    clock.claim('viewer', video);
    await pass(15);

    expect(surfaces()).toEqual(['viewer:15']);
  });

  it('counts nothing while a video is paused and nothing else is on', async () => {
    clock.claim('viewer', video);
    await pass(5);
    clock.claim('viewer', null);
    await pass(60);

    expect(surfaces()).toEqual(['viewer:5']);
  });

  it('counts nothing for no surface at all', async () => {
    await pass(60);
    expect(sent).toEqual([]);
  });
});

describe('the background', () => {
  it('counts playing audio', async () => {
    clock.claim('audio', audio);
    clock.setActive(false);
    await pass(15);

    expect(surfaces()).toEqual(['listener:15']);
  });

  it('does not count reading, or the feed tab', async () => {
    clock.setFeedFocused(true);
    clock.claim('reader', read);
    await pass(5);
    clock.setActive(false);
    await pass(60);

    expect(surfaces()).toEqual(['reader:5']);
    clock.claim('audio', audio);
    clock.claim('reader', null);
    await pass(15);
    expect(surfaces()).toEqual(['reader:5', 'listener:15']);
  });

  it('loses nothing to a timer that did not fire', async () => {
    clock.claim('audio', audio);
    // A throttled app: no tick for a minute, then one.
    jest.setSystemTime(Date.now() + 60_000);
    clock.tick();
    clock.claim('audio', null);
    await pass(0);

    // The second is the closing heartbeat.
    expect(surfaces()).toEqual(['listener:60', 'listener:60']);
  });
});

describe('sessions and heartbeats', () => {
  it('sends a running total every 15 s, and ended at the end', async () => {
    clock.claim('reader', read);
    await pass(31);
    clock.claim('reader', null);
    await pass(0);

    expect(sent.map((b) => [b.activeSeconds, b.ended ?? false])).toEqual([
      [15, false],
      [30, false],
      [31, true],
    ]);
    expect(new Set(sent.map((b) => b.clientSessionId)).size).toBe(1);
    expect(sent[0]).toMatchObject({
      surface: 'reader',
      contentItemId: 'r',
      fromFeed: true,
      startedAt: new Date(2026, 9, 16, 12, 0, 0).toISOString(),
    });
  });

  it('starts a new session on returning to a surface', async () => {
    clock.claim('reader', read);
    await pass(5);
    clock.claim('reader', null);
    await pass(5);
    clock.claim('reader', read);
    await pass(5);
    clock.claim('reader', null);
    await pass(0);

    expect(surfaces()).toEqual(['reader:5', 'reader:5']);
    expect(new Set(sent.map((b) => b.clientSessionId)).size).toBe(2);
  });

  it('retries a failed heartbeat with the next one', async () => {
    clock.claim('reader', read);
    down = true;
    await pass(15);
    down = false;
    await pass(15);

    expect(surfaces()).toEqual(['reader:15', 'reader:30']);
    expect(totals.get(sent[1].clientSessionId)).toBe(30);
  });

  it('retries an ended session whose last heartbeat failed', async () => {
    down = true;
    clock.claim('reader', read);
    await pass(7);
    clock.claim('reader', null);
    await pass(0);
    expect(surfaces()).toEqual(['reader:7']);

    down = false;
    clock.claim('audio', audio);
    await pass(15);

    expect(
      sent.slice(1).map((b) => [b.surface, b.activeSeconds, b.ended]),
    ).toEqual([
      ['reader', 7, true],
      ['listener', 15, undefined],
    ]);
  });

  it('keeps the totals of at most 20 unsent ended sessions', async () => {
    down = true;
    for (let i = 0; i < MAX_UNSENT_ENDED + 5; i++) {
      clock.claim('reader', { ...read, contentItemId: `r${i}` });
      await pass(2);
      clock.claim('reader', null);
    }
    sent = [];
    down = false;
    clock.claim('audio', audio);
    await pass(15);

    const endedBodies = sent.filter((b) => b.ended);
    expect(endedBodies).toHaveLength(MAX_UNSENT_ENDED);
    expect(endedBodies[0].contentItemId).toBe('r5');
  });

  it('ends a session at local midnight and starts the next', async () => {
    jest.setSystemTime(new Date(2026, 9, 16, 23, 59, 50));
    clock.stop();
    clock = createUsageClock({ send: fakeSend });
    clock.start();
    clock.claim('reader', read);
    await pass(25);

    const [first, second] = sent;
    expect(first).toMatchObject({ activeSeconds: 10, ended: true });
    expect(second.clientSessionId).not.toBe(first.clientSessionId);
    expect(second.startedAt).toBe(new Date(2026, 9, 17, 0, 0, 0).toISOString());
    expect(surfaces()).toEqual(['reader:10', 'reader:15']);
  });

  it('says when the date changes', async () => {
    jest.setSystemTime(new Date(2026, 9, 16, 23, 59, 58));
    const onNewDay = jest.fn();
    clock.stop();
    clock = createUsageClock({ send: fakeSend });
    clock.onNewDay(onNewDay);
    clock.start();
    await pass(1);
    expect(onNewDay).not.toHaveBeenCalled();
    await pass(2);
    expect(onNewDay).toHaveBeenCalledTimes(1);
  });
});

describe('usedSec', () => {
  it('is the server answer plus what it has not counted', async () => {
    base = 100;
    clock.setServer({ limitSec: 600, usedSec: 100 });
    clock.setFeedFocused(true);
    await pass(4);

    expect(clock.getSnapshot()).toMatchObject({ limitSec: 600, usedSec: 104 });
  });

  it('leaves out what was not opened from the feed', async () => {
    base = 100;
    clock.setServer({ limitSec: 600, usedSec: 100 });
    clock.claim('reader', saved);
    await pass(20);

    expect(clock.getSnapshot().usedSec).toBe(100);
  });

  it('does not jump when a heartbeat is answered', async () => {
    base = 100;
    clock.setServer({ limitSec: 600, usedSec: 100 });
    clock.claim('reader', read);
    const seen: number[] = [];
    clock.subscribe(() => seen.push(clock.getSnapshot().usedSec));
    await pass(31);

    expect(seen).toEqual(Array.from({ length: 31 }, (_, i) => 101 + i));
    expect(clock.getSnapshot().limitSec).toBe(600);
  });
});

describe('reading today from the server', () => {
  const flush = () => act(() => jest.advanceTimersByTimeAsync(10));
  let queryClient: QueryClient;
  let listener: (state: string) => void;
  let feedLimit: { limitSec: number; usedSec: number };
  let reads: number;
  let shown: { limitSec?: number; usedSec: number };

  const Show = () => {
    shown = useUsage();
    return null;
  };
  const Providers = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>
        <PlayerProvider>
          <UsageProvider>{children}</UsageProvider>
        </PlayerProvider>
      </I18nextProvider>
    </QueryClientProvider>
  );

  beforeEach(() => {
    reads = 0;
    feedLimit = { limitSec: 900, usedSec: 60 };
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _: string,
      fn: (state: string) => void,
    ) => {
      listener = fn;
      return { remove: jest.fn() };
    }) as never);
    jest.mocked(http).mockImplementation((async (path: string) => {
      if (path !== '/usage/today') return undefined;
      reads++;
      return { localDate: '2026-10-16', feedLimit };
    }) as typeof http);
  });
  afterEach(() => queryClient.clear());

  it('reads at launch, on a return to the foreground, and when asked again', async () => {
    await render(<Show />, { wrapper: Providers });
    await flush();
    expect(reads).toBe(1);
    expect(shown).toEqual({
      limitSec: 900,
      usedSec: 60,
      popupOpen: false,
    });

    feedLimit = { limitSec: 900, usedSec: 90 };
    await act(async () => listener('background'));
    await flush();
    expect(reads).toBe(1);
    await act(async () => listener('active'));
    await flush();
    expect(reads).toBe(2);
    expect(shown.usedSec).toBe(90);

    feedLimit = { limitSec: 1200, usedSec: 90 };
    await act(() =>
      queryClient.invalidateQueries({ queryKey: ['/usage/today'] }),
    );
    await flush();
    expect(reads).toBe(3);
    expect(shown.limitSec).toBe(1200);
  });
});
