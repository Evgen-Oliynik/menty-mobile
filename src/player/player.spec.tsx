import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import type { ContentResponse } from '../api/generated/model';
import { http } from '../api/http';
import { PlayerProvider, usePlayer, usePlayerProgress } from './player';

// By hand too: without it `requireMock` gives a copy the app does not use.
jest.mock('expo-audio');

const mockReplaced = new Set<() => void>();
jest.mock('../api/http', () => ({
  ...jest.requireActual('../api/http'),
  http: jest.fn(),
  onSessionReplaced: (listener: () => void) => {
    mockReplaced.add(listener);
    return () => mockReplaced.delete(listener);
  },
}));

const audio =
  jest.requireMock<typeof import('../../__mocks__/expo-audio')>('expo-audio');
const native = audio.player;

const content = (
  id: string,
  rest: Partial<ContentResponse> = {},
): ContentResponse => ({
  author: null,
  blocks: [],
  canonicalUrl: `https://example.com/${id}`,
  contentItemId: id,
  format: 'listen',
  fullText: false,
  imageUrl: `https://example.com/${id}.jpg`,
  lengthSec: 720,
  playback: {
    type: 'audio',
    audioUrl: `https://example.com/${id}.mp3`,
    mime: 'audio/mpeg',
  },
  playerKind: 'listener',
  positionSec: 0,
  publishedAt: null,
  source: { key: 'src', name: 'The Source', iconUrl: null },
  title: `Title ${id}`,
  ...rest,
});

let items: Record<string, ContentResponse>;
let client: QueryClient;

const settle = () => act(() => jest.advanceTimersByTimeAsync(0));

const setUp = () =>
  renderHook(() => ({ player: usePlayer(), progress: usePlayerProgress() }), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <PlayerProvider>{children}</PlayerProvider>
      </QueryClientProvider>
    ),
  });
type Hook = Awaited<ReturnType<typeof setUp>>['result'];

async function run(action: () => void) {
  await act(async () => action());
  await settle();
}

/** The native player has loaded its source. */
const loaded = () =>
  run(() => {
    native.isLoaded = true;
    native.duration = 720;
    native.emit();
  });

/** `seconds` of playing, reported every half second as the native side does. */
async function listen(seconds: number) {
  for (let i = 0; i < seconds * 2; i++) {
    await act(() => jest.advanceTimersByTimeAsync(500));
    native.currentTime += 0.5;
    await act(async () => native.emit());
  }
  await settle();
}

async function start(result: Hook, id = 'a') {
  await run(() => result.current.player.play(id, true));
  await loaded();
  await run(() => native.emit());
}

/** The progress saved so far, as `[id, body]`. */
const saves = () =>
  jest
    .mocked(http)
    .mock.calls.filter(([url]) => url.endsWith('/progress'))
    .map(([url, init]) => [
      url.split('/')[2],
      JSON.parse(init!.body as string),
    ]);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-16T18:00:00.000Z') });
  jest.clearAllMocks();
  mockReplaced.clear();
  native.replace(null);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  items = { a: content('a'), b: content('b') };
  jest.mocked(http).mockImplementation(async (url) => {
    if (url.endsWith('/progress')) return undefined;
    const item = items[url.split('/')[2]];
    if (!item) throw new Error('offline');
    return item;
  });
});
afterEach(() => client.clear());

it('plays in silent mode and in the background', async () => {
  await setUp();
  expect(audio.setAudioModeAsync).toHaveBeenCalledWith({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'doNotMix',
  });
});

it('loads an item, plays it and shows it on the lock screen', async () => {
  const { result } = await setUp();
  await run(() => result.current.player.play('a', true));
  expect(result.current.player.status).toBe('loading');
  expect(native.replace).toHaveBeenLastCalledWith({
    uri: 'https://example.com/a.mp3',
  });
  expect(native.play).not.toHaveBeenCalled();

  await loaded();
  expect(result.current.player.status).toBe('playing');
  expect(result.current.player.item).toMatchObject({
    contentItemId: 'a',
    fromFeed: true,
  });
  expect(result.current.progress).toEqual({ position: 0, duration: 720 });
  expect(native.seekTo).not.toHaveBeenCalled();
  expect(native.setActiveForLockScreen).toHaveBeenCalledWith(
    true,
    {
      title: 'Title a',
      artist: 'The Source',
      artworkUrl: 'https://example.com/a.jpg',
    },
    expect.objectContaining({ showSeekBackward: true, showSeekForward: true }),
  );
});

it('pauses, saving the position, and resumes', async () => {
  const { result } = await setUp();
  await start(result);
  native.currentTime = 42.7;

  await run(() => result.current.player.pause());
  expect(result.current.player.status).toBe('paused');
  expect(saves()).toEqual([['a', { positionSec: 42 }]]);
  // The native player reporting the same pause saves nothing more.
  await run(() => native.emit());
  expect(saves()).toHaveLength(1);

  await run(() => result.current.player.resume());
  expect(result.current.player.status).toBe('playing');
});

it('follows a pause and a play from the lock screen', async () => {
  const { result } = await setUp();
  await start(result);

  await run(() => {
    native.currentTime = 30;
    native.playing = false;
    native.emit();
  });
  expect(result.current.player.status).toBe('paused');
  expect(saves()).toEqual([['a', { positionSec: 30 }]]);

  await run(() => {
    native.playing = true;
    native.emit();
  });
  expect(result.current.player.status).toBe('playing');
});

it('starts from a saved position past the first seconds', async () => {
  items.a = content('a', { positionSec: 220 });
  const { result } = await setUp();
  await start(result);
  expect(native.seekTo).toHaveBeenCalledWith(220);
  expect(result.current.progress.position).toBe(220);
});

it('starts over from a position of five seconds or less', async () => {
  items.a = content('a', { positionSec: 5 });
  const { result } = await setUp();
  await start(result);
  expect(native.seekTo).not.toHaveBeenCalled();
});

it('stays paused when paused before it loaded', async () => {
  const { result } = await setUp();
  await run(() => result.current.player.play('a', true));
  await run(() => result.current.player.pause());
  await loaded();
  expect(native.play).not.toHaveBeenCalled();
  expect(result.current.player.status).toBe('paused');
  expect(saves()).toEqual([]);
});

it('replaces what was playing, saving where it was', async () => {
  const { result } = await setUp();
  await start(result);
  native.currentTime = 100;

  await run(() => result.current.player.play('b', false));
  expect(saves()).toEqual([['a', { positionSec: 100 }]]);
  expect(native.pause).toHaveBeenCalled();
  expect(native.replace).toHaveBeenLastCalledWith({
    uri: 'https://example.com/b.mp3',
  });
  await loaded();
  expect(result.current.player.item).toMatchObject({
    contentItemId: 'b',
    fromFeed: false,
  });
  expect(result.current.player.status).toBe('playing');
});

it('saves every ten seconds while playing', async () => {
  const { result } = await setUp();
  await start(result);

  await listen(9);
  expect(saves()).toEqual([]);
  await listen(1);
  expect(saves()).toEqual([['a', { positionSec: 10 }]]);
  await listen(10);
  expect(saves()).toEqual([
    ['a', { positionSec: 10 }],
    ['a', { positionSec: 20 }],
  ]);

  await run(() => result.current.player.pause());
  jest.mocked(http).mockClear();
  await listen(30);
  expect(saves()).toEqual([]);
});

it('sends the completion at the end, and plays again from the start', async () => {
  const { result } = await setUp();
  await start(result);

  await run(() => {
    native.currentTime = 720;
    native.playing = false;
    native.emit({ didJustFinish: true });
  });
  expect(result.current.player.status).toBe('ended');
  expect(saves()).toEqual([['a', { positionSec: 720, completed: true }]]);

  // Another item must not save the end over the completion.
  await run(() => result.current.player.resume());
  expect(native.seekTo).toHaveBeenLastCalledWith(0);
  expect(result.current.player.status).toBe('playing');
});

it('saves nothing when an ended item is stopped', async () => {
  const { result } = await setUp();
  await start(result);
  await run(() => {
    native.playing = false;
    native.emit({ didJustFinish: true });
  });
  jest.mocked(http).mockClear();

  await run(() => result.current.player.stop());
  expect(saves()).toEqual([]);
});

it('seeks and skips inside the item', async () => {
  const { result } = await setUp();
  await start(result);

  await run(() => result.current.player.seek(100));
  expect(result.current.progress.position).toBe(100);
  await run(() => result.current.player.skip(1));
  expect(native.seekTo).toHaveBeenLastCalledWith(115);
  await run(() => result.current.player.skip(-1));
  expect(native.seekTo).toHaveBeenLastCalledWith(100);
  await run(() => result.current.player.seek(9999));
  expect(native.seekTo).toHaveBeenLastCalledWith(720);
  await run(() => result.current.player.seek(-1));
  expect(native.seekTo).toHaveBeenLastCalledWith(0);
});

it('saves the position and lets go of the item on stop', async () => {
  const { result } = await setUp();
  await start(result);
  native.currentTime = 55;

  await run(() => result.current.player.stop());
  expect(saves()).toEqual([['a', { positionSec: 55 }]]);
  expect(result.current.player.item).toBeUndefined();
  expect(result.current.player.status).toBeUndefined();
  expect(native.clearLockScreenControls).toHaveBeenCalled();
  expect(native.replace).toHaveBeenLastCalledWith(null);
});

it('stops, saving nothing, when the session is replaced', async () => {
  const { result } = await setUp();
  await start(result);

  await run(() => mockReplaced.forEach((listener) => listener()));
  expect(native.playing).toBe(false);
  expect(native.clearLockScreenControls).toHaveBeenCalled();
  expect(result.current.player.item).toBeUndefined();
  expect(saves()).toEqual([]);
});

it.each([
  ['has nothing to play', () => (items.a = content('a', { playback: null }))],
  ['cannot be fetched', () => delete items.a],
])('is in error when the item %s', async (_, arrange) => {
  arrange();
  const { result } = await setUp();
  await run(() => result.current.player.play('a', true));
  expect(result.current.player.status).toBe('error');
  expect(native.play).not.toHaveBeenCalled();
});

it('is in error when the audio fails, and tries again on play', async () => {
  const { result } = await setUp();
  await start(result);

  await run(() => native.emit({ error: 'HTTP 404' }));
  expect(result.current.player.status).toBe('error');

  await run(() => result.current.player.play('a', true));
  await loaded();
  expect(result.current.player.status).toBe('playing');
});
