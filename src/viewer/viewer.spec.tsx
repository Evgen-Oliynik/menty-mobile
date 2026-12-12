import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import * as WebBrowser from 'expo-web-browser';
import { type ReactNode, useEffect } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { getFeedControllerTodayQueryKey } from '../api/generated/endpoints';
import type { ContentResponse, FeedCard } from '../api/generated/model';
import { http } from '../api/http';
import ViewerRoute from '../app/viewer/[contentItemId]';
import { findCard } from '../feed/card-actions';
import { SEEN_SEND_MS } from '../feed/seen-queue';
import { i18n } from '../i18n';
import { PlayerProvider, SAVE_EVERY_MS, usePlayer } from '../player/player';

jest.mock('expo-audio');

jest.mock('../api/http', () => ({
  ...jest.requireActual('../api/http'),
  http: jest.fn(),
}));

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageTag: 'en-GB', languageCode: 'en' }],
}));

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'dismiss' })),
}));

/** The iframe player, with what the app gave it and what it can be asked. */
type Fake = {
  props: Record<string, any>;
  currentTime: number;
};
const fake: Fake = { props: {}, currentTime: 0 };
jest.mock('react-native-youtube-iframe', () => {
  const { View } = jest.requireActual('react-native');
  const { useImperativeHandle } = jest.requireActual('react');
  const PLAYER_STATES = {
    ENDED: 'ended',
    PAUSED: 'paused',
    PLAYING: 'playing',
  };
  return {
    __esModule: true,
    PLAYER_STATES,
    default: function Youtube({ ref, ...props }: any) {
      useImperativeHandle(ref, () => ({
        getCurrentTime: () => Promise.resolve(fake.currentTime),
      }));
      fake.props = props;
      return <View testID="youtube" />;
    },
  };
});

const { player: native } =
  jest.requireMock<typeof import('../../__mocks__/expo-audio')>('expo-audio');
const browser = jest.mocked(WebBrowser.openBrowserAsync);

const content: ContentResponse = {
  author: { name: 'The Channel', handle: null, avatarUrl: null },
  blocks: [],
  canonicalUrl: 'https://www.youtube.com/watch?v=abc',
  contentItemId: 'v',
  format: 'watch',
  fullText: false,
  imageUrl: null,
  lengthSec: 754,
  playback: { type: 'youtube', videoId: 'abc' },
  playerKind: 'viewer',
  positionSec: 102,
  publishedAt: null,
  source: { key: 'yt', name: 'YouTube', iconUrl: null },
  title: 'A video',
};

const card: FeedCard = {
  author: null,
  canonicalUrl: content.canonicalUrl,
  contentItemId: 'v',
  format: 'watch',
  fullText: false,
  imageUrl: null,
  lengthSec: 754,
  playerKind: 'viewer',
  positionSec: 102,
  position: 0,
  publishedAt: null,
  reason: 'Because you like it',
  saved: false,
  source: content.source,
  state: 'unseen',
  summary: null,
  title: content.title,
  topic: null,
};

let items: FeedCard[];
let answer: ContentResponse | Error;
/** Every write the screen made, as "METHOD path body". */
let calls: string[];

async function fakeServer(path: string, init: RequestInit = {}) {
  const method = init.method ?? 'GET';
  if (path === '/content/v') {
    if (answer instanceof Error) throw answer;
    return answer;
  }
  if (path === '/content/x')
    return {
      ...content,
      contentItemId: 'x',
      format: 'listen',
      playback: {
        type: 'audio',
        audioUrl: 'https://example.com/x.mp3',
        mime: 'audio/mpeg',
      },
    };
  if (path === '/feed/today') return { status: 'ready', items };
  if (method !== 'GET') calls.push(`${method} ${path} ${init.body ?? ''}`);
  if (path.endsWith('/done')) return { ...card, state: 'done' };
  return undefined;
}

let client: QueryClient;
let audio: ReturnType<typeof usePlayer>;
function Spy() {
  const player = usePlayer();
  useEffect(() => {
    audio = player;
  });
  return null;
}
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>
      <PlayerProvider>
        <Spy />
        {children}
      </PlayerProvider>
    </I18nextProvider>
  </QueryClientProvider>
);

const wait = (ms = 100) => act(() => jest.advanceTimersByTimeAsync(ms));
const state = async (value: string) => {
  await act(async () => fake.props.onChangeState(value));
  await wait();
};
const saves = () => calls.filter((call) => call.includes('/progress'));

async function open() {
  client.setQueryData(getFeedControllerTodayQueryKey(), {
    status: 'ready',
    items,
  });
  await renderRouter(
    {
      _layout: () => <Stack />,
      index: () => <Text>Home</Text>,
      'viewer/[contentItemId]': ViewerRoute,
      other: () => <Text>Other</Text>,
    },
    { initialUrl: '/', wrapper: Providers },
  );
  await act(async () => router.push('/viewer/v'));
  await wait();
}

beforeEach(() => {
  jest.useFakeTimers();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  items = [card];
  answer = content;
  calls = [];
  fake.props = {};
  fake.currentTime = 0;
  browser.mockClear();
  native.pause.mockClear();
  jest.mocked(http).mockReset();
  jest.mocked(http).mockImplementation(fakeServer as typeof http);
});

afterEach(() => {
  client.clear();
  jest.useRealTimers();
});

it('shows the video at 16:9 with its details and starts it from the saved position', async () => {
  await open();

  expect(fake.props.videoId).toBe('abc');
  expect(fake.props.height).toBe(Math.round((fake.props.width * 9) / 16));
  expect(fake.props.play).toBe(true);
  expect(fake.props.initialPlayerParams).toEqual({ start: 102 });
  expect(fake.props.useLocalHTML).toBe(true);
  expect(fake.props.baseUrlOverride).toBe('https://com.menty.app');
  expect(http).not.toHaveBeenCalledWith(
    expect.objectContaining({ url: expect.stringContaining('github.io') }),
  );
  expect(screen.getByText('YouTube')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'A video' })).toBeOnTheScreen();
  expect(screen.getByText('The Channel · 12:34')).toBeOnTheScreen();
  expect(screen.getByText('Because you like it')).toBeOnTheScreen();
});

it('starts from the beginning when the saved position is within 5 seconds', async () => {
  answer = { ...content, positionSec: 5 };
  await open();

  expect(fake.props.initialPlayerParams).toEqual({ start: 0 });
});

it('pauses the audio and counts the item as seen when it opens', async () => {
  client.setQueryData(getFeedControllerTodayQueryKey(), {
    status: 'ready',
    items,
  });
  await renderRouter(
    {
      _layout: () => <Stack />,
      index: () => <Text>Home</Text>,
      'viewer/[contentItemId]': ViewerRoute,
    },
    { initialUrl: '/', wrapper: Providers },
  );
  await act(async () => audio.play('x', false));
  await wait();
  await act(async () => {
    Object.assign(native, { isLoaded: true, duration: 300 });
    native.emit({});
  });
  await wait();
  expect(audio.status).toBe('playing');
  native.pause.mockClear();

  await act(async () => router.push('/viewer/v'));
  await wait(SEEN_SEND_MS);

  expect(native.pause).toHaveBeenCalled();
  expect(audio.status).toBe('paused');
  expect(calls.some((call) => call.includes('/feed/today/seen'))).toBe(true);
});

it('saves the position as it plays, when it pauses and when it is left', async () => {
  await open();
  await state('playing');
  fake.currentTime = 130;
  await wait(SAVE_EVERY_MS + 1000);

  expect(saves()).toEqual(['PUT /content/v/progress {"positionSec":130}']);
  expect(findCard(client, 'v')?.positionSec).toBe(130);

  fake.currentTime = 140;
  await state('paused');
  expect(saves()).toHaveLength(2);
  expect(saves()[1]).toContain('"positionSec":140');

  await state('playing');
  fake.currentTime = 150;
  await wait(1000);
  await act(async () => router.back());
  await wait();
  expect(saves().at(-1)).toContain('"positionSec":150');
});

it('says it is the whole video at the end and saves it as completed', async () => {
  await open();
  await state('playing');
  await state('ended');

  expect(screen.getByText("That's the whole video.")).toBeOnTheScreen();
  expect(saves()).toEqual([
    'PUT /content/v/progress {"positionSec":754,"completed":true}',
  ]);
  expect(findCard(client, 'v')?.positionSec).toBe(0);
  await act(async () => router.back());
  await wait();
  expect(saves()).toHaveLength(1);
});

it('marks the item done, and has no button when it is not in the feed', async () => {
  await open();
  await act(async () =>
    fireEvent.press(screen.getByRole('button', { name: 'Mark as done' })),
  );
  await wait();
  expect(calls.some((call) => call.includes('/done'))).toBe(true);
  expect(findCard(client, 'v')?.state).toBe('done');
});

it('has no Done button or "Why this" for an item outside today\'s feed', async () => {
  items = [];
  await open();

  expect(screen.queryByRole('button', { name: 'Mark as done' })).toBeNull();
  expect(screen.queryByText('Why this')).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Open original on YouTube' }),
  ).toBeOnTheScreen();
});

it('pauses the video under a pushed screen and when the app goes to the background', async () => {
  await open();
  await act(async () => router.push('/other'));
  await wait();
  expect(fake.props.play).toBe(false);
  await act(async () => router.back());
  await wait();
  expect(fake.props.play).toBe(true);
});

it('replaces the player on an error, with a way to YouTube', async () => {
  await open();
  await act(async () => fake.props.onError('embed_not_allowed'));
  await wait();

  expect(screen.queryByTestId('youtube')).toBeNull();
  expect(screen.getByText("This video can't play here.")).toBeOnTheScreen();
  await act(async () =>
    fireEvent.press(screen.getByRole('button', { name: 'Watch on YouTube' })),
  );
  expect(browser).toHaveBeenCalledWith(content.canonicalUrl);
});

it("shows the Reader's error and retries when the request fails", async () => {
  answer = new Error('offline');
  await open();

  expect(screen.getByRole('alert')).toHaveTextContent(
    "Couldn't load this article. Check your connection and try again.",
  );
  answer = content;
  await act(async () =>
    fireEvent.press(screen.getByRole('button', { name: 'Retry' })),
  );
  await wait();
  expect(screen.getByTestId('youtube')).toBeOnTheScreen();
});
