import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import * as WebBrowser from 'expo-web-browser';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { getFeedControllerTodayQueryKey } from '../api/generated/endpoints';
import type { ContentResponse, FeedCard } from '../api/generated/model';
import { ApiError, http } from '../api/http';
import ListenerRoute from '../app/listener/[contentItemId]';
import { findCard } from '../feed/card-actions';
import { i18n } from '../i18n';
import { PlayerProvider } from './player';

// By hand too: without it `requireMock` gives a copy the app does not use.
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

const { player: native } =
  jest.requireMock<typeof import('../../__mocks__/expo-audio')>('expo-audio');
const browser = jest.mocked(WebBrowser.openBrowserAsync);

const content: ContentResponse = {
  author: null,
  blocks: [],
  canonicalUrl: 'https://example.com/a',
  contentItemId: 'a',
  format: 'listen',
  fullText: false,
  imageUrl: 'https://example.com/a.jpg',
  lengthSec: 300,
  playback: {
    type: 'audio',
    audioUrl: 'https://example.com/a.mp3',
    mime: 'audio/mpeg',
  },
  playerKind: 'listener',
  positionSec: 102,
  publishedAt: null,
  source: { key: 'src', name: 'The Source', iconUrl: null },
  title: 'An episode',
};

const card: FeedCard = {
  author: null,
  canonicalUrl: content.canonicalUrl,
  contentItemId: 'a',
  format: 'listen',
  fullText: false,
  imageUrl: content.imageUrl,
  lengthSec: 300,
  playerKind: 'listener',
  positionSec: 102,
  position: 0,
  publishedAt: null,
  reason: 'Why',
  saved: false,
  source: content.source,
  state: 'seen',
  summary: null,
  title: content.title,
  topic: null,
};

/** What the fake server has. */
let items: FeedCard[];
let playable: boolean;
let failure: ApiError | undefined;
/** The writes of the Done button and of ↗, as "METHOD path". */
let calls: string[];

async function fakeServer(path: string, init: RequestInit = {}) {
  const method = init.method ?? 'GET';
  if (path === '/content/a') {
    return playable ? content : { ...content, playback: null };
  }
  if (path === '/feed/today') return { status: 'ready', items };
  if (!path.startsWith('/feed/today/items')) return undefined;
  calls.push(`${method} ${path}`);
  if (!path.endsWith('/done')) return undefined;
  if (failure) throw failure;
  return { ...card, state: method === 'PUT' ? 'done' : 'seen' };
}

let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>
      <PlayerProvider>{children}</PlayerProvider>
    </I18nextProvider>
  </QueryClientProvider>
);

const wait = () => act(() => jest.advanceTimersByTimeAsync(100));
const report = async (state: Partial<typeof native>, event = {}) => {
  await act(async () => {
    Object.assign(native, state);
    native.emit(event);
  });
  await wait();
};
const press = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await wait();
};
const button = (name: string) => screen.queryByRole('button', { name });
const seekBar = () => screen.getByTestId('seek-bar');
const cached = () => findCard(client, 'a');

/** The Listener over a first screen, loaded and playing. */
async function open() {
  client.setQueryData(getFeedControllerTodayQueryKey(), {
    status: 'ready',
    items,
  });
  await renderRouter(
    {
      _layout: () => <Stack />,
      index: () => <Text>Home</Text>,
      'listener/[contentItemId]': ListenerRoute,
    },
    { initialUrl: '/', wrapper: Providers },
  );
  await act(async () => router.push('/listener/a'));
  await wait();
  if (playable) await report({ isLoaded: true, duration: 300 });
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-16T18:00:00.000Z') });
  jest.clearAllMocks();
  native.replace(null);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  items = [card];
  playable = true;
  failure = undefined;
  calls = [];
  jest.mocked(http).mockImplementation(fakeServer as typeof http);
});
afterEach(() => client.clear());

it('shows the episode and plays it from where it stopped', async () => {
  await open();

  expect(screen.getByRole('header', { name: 'An episode' })).toBeOnTheScreen();
  expect(screen.getByText('The Source')).toBeOnTheScreen();
  expect(screen.getByTestId('listener-artwork')).toBeOnTheScreen();
  expect(screen.getByText('1:42')).toBeOnTheScreen();
  expect(screen.getByText('−3:18')).toBeOnTheScreen();
  expect(button('Pause')).toBeOnTheScreen();
  expect(button('CC')).toBeNull();
  expect(native.playing).toBe(true);
});

it('pauses and plays', async () => {
  await open();

  await press('Pause');
  expect(native.playing).toBe(false);
  await press('Play');
  expect(native.playing).toBe(true);
});

it('skips 15 seconds back and forwards', async () => {
  await open();

  await press('Forward 15 seconds');
  expect(native.seekTo).toHaveBeenLastCalledWith(117);
  await press('Back 15 seconds');
  expect(native.seekTo).toHaveBeenLastCalledWith(102);
});

it('seeks where the finger is lifted', async () => {
  await open();
  await fireEvent(seekBar(), 'layout', {
    nativeEvent: { layout: { width: 300 } },
  });
  // The bar starts 16 points into the screen.
  const at = (x: number) => ({
    nativeEvent: { pageX: x + 16, locationX: x },
  });
  native.seekTo.mockClear();

  await fireEvent(seekBar(), 'responderGrant', at(60));
  await fireEvent(seekBar(), 'responderMove', at(150));
  expect(screen.getByText('2:30')).toBeOnTheScreen();
  expect(native.seekTo).not.toHaveBeenCalled();

  await fireEvent(seekBar(), 'responderRelease', at(200));
  expect(native.seekTo).toHaveBeenCalledTimes(1);
  expect(native.seekTo).toHaveBeenLastCalledWith(200);
  expect(screen.getByText('3:20')).toBeOnTheScreen();
});

it('is adjustable with a screen reader', async () => {
  await open();
  const adjust = (actionName: string) =>
    fireEvent(seekBar(), 'accessibilityAction', {
      nativeEvent: { actionName },
    });

  expect(seekBar()).toHaveProp('accessibilityRole', 'adjustable');
  expect(seekBar()).toHaveAccessibilityValue({
    now: 102,
    max: 300,
    text: '1:42 of 5:00',
  });
  await adjust('increment');
  expect(native.seekTo).toHaveBeenLastCalledWith(117);
  await adjust('decrement');
  expect(native.seekTo).toHaveBeenLastCalledWith(102);
});

it('marks the episode done, and undoes it', async () => {
  await open();

  await press('Mark as done');
  expect(cached()?.state).toBe('done');
  await press('Done');
  expect(cached()?.state).toBe('seen');
  expect(button('Mark as done')).toBeOnTheScreen();
  expect(calls).toEqual([
    'PUT /feed/today/items/a/done',
    'DELETE /feed/today/items/a/done',
  ]);
});

it('says so when Done fails', async () => {
  failure = new ApiError(500, 'internal_error', 'Broken');
  await open();

  await press('Mark as done');

  expect(cached()?.state).toBe('seen');
  expect(
    screen.getByText("That didn't work. Your change was undone."),
  ).toBeOnTheScreen();
});

it('has no Done for an item that is not in today’s feed', async () => {
  items = [];
  await open();

  expect(button('Mark as done')).toBeNull();
  expect(button('Done')).toBeNull();
  expect(button('Open original')).toBeOnTheScreen();
});

it('says the episode is over, and starts it again', async () => {
  await open();
  expect(screen.queryByText("That's the whole episode.")).toBeNull();

  await report({ playing: false, currentTime: 300 }, { didJustFinish: true });

  expect(screen.getByText("That's the whole episode.")).toBeOnTheScreen();
  expect(button('Mark as done')).toBeOnTheScreen();
  expect(cached()?.state).toBe('seen');
  await press('Play');
  expect(native.seekTo).toHaveBeenLastCalledWith(0);
  expect(screen.queryByText("That's the whole episode.")).toBeNull();
});

it('says so when the item cannot play', async () => {
  playable = false;
  await open();

  expect(screen.getByRole('alert')).toHaveTextContent("Couldn't play this.");
  await press('Open original');
  expect(browser).toHaveBeenCalledWith(content.canonicalUrl);
});

it('opens the original', async () => {
  await open();

  await press('Open original');

  expect(browser).toHaveBeenCalledWith(content.canonicalUrl);
  expect(calls).toEqual(['POST /feed/today/items/a/open-original']);
});

it('closes and keeps playing', async () => {
  await open();
  native.clearLockScreenControls.mockClear();

  await press('Close');

  expect(screen.getByText('Home')).toBeOnTheScreen();
  expect(button('Close')).toBeNull();
  expect(native.playing).toBe(true);
  expect(native.clearLockScreenControls).not.toHaveBeenCalled();
});

it('stays paused when opened again', async () => {
  await open();
  await press('Pause');
  await press('Close');

  await act(async () => router.push('/listener/a'));
  await wait();

  expect(native.playing).toBe(false);
  expect(button('Play')).toBeOnTheScreen();
});
