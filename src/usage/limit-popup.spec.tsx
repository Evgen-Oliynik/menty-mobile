import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { type ReactElement, type ReactNode, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Pressable, Text } from 'react-native';

import type { ContentResponse, HeartbeatRequest } from '../api/generated/model';
import { http } from '../api/http';
import { MinutesLeft } from '../feed/feed-header';
import { i18n } from '../i18n';
import { PlayerProvider, usePlayer } from '../player/player';
import {
  useFeedUsage,
  useLimitPopupOpen,
  UsageProvider,
  useUsage,
  useUsageClaim,
  useUsagePlace,
} from './usage-provider';

jest.mock('expo-audio');
jest.mock('expo-router', () => ({
  useIsFocused: () => true,
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageTag: 'en-GB', languageCode: 'en' }],
}));
jest.mock('../api/http', () => ({
  ...jest.requireActual('../api/http'),
  http: jest.fn(),
}));

const { player: native } =
  jest.requireMock<typeof import('../../__mocks__/expo-audio')>('expo-audio');

const episode: ContentResponse = {
  author: null,
  blocks: [],
  canonicalUrl: 'https://example.com/a',
  contentItemId: 'a',
  format: 'listen',
  fullText: false,
  imageUrl: null,
  lengthSec: 7200,
  playback: {
    type: 'audio',
    audioUrl: 'https://example.com/a.mp3',
    mime: 'audio/mpeg',
  },
  playerKind: 'listener',
  positionSec: 0,
  publishedAt: null,
  source: { key: 'src', name: 'The Source', iconUrl: null },
  title: 'An episode',
};

/** The fake server's day, limit and what it counted before the test. */
let limitSec: number;
let base: number;
let totals: Map<string, number>;
let startDay: number;
let client: QueryClient;

const usedSec = () =>
  new Date().getDate() !== startDay
    ? 0
    : base + [...totals.values()].reduce((n, v) => n + v, 0);
const answer = () => ({
  localDate: '2026-10-16',
  feedLimit: { limitSec, usedSec: usedSec() },
});

/** Stands in for the Feed tab. */
function FeedTab() {
  useFeedUsage();
  return <MinutesLeft />;
}
/** Stands in for the Reader: counted from the feed, not from the Library. */
function ReaderScreen({ fromFeed }: { fromFeed: boolean }) {
  useUsageClaim('reader', { surface: 'reader', contentItemId: 'r', fromFeed });
  useUsagePlace(fromFeed);
  return <Text>reader</Text>;
}
/** Stands in for the Viewer's pause rule: paused by the pop-up for good. */
function VideoScreen() {
  const open = useLimitPopupOpen();
  const [wantsPlay, setWantsPlay] = useState(true);
  if (open && wantsPlay) setWantsPlay(false);
  useUsageClaim(
    'viewer',
    wantsPlay
      ? { surface: 'viewer', contentItemId: 'v', fromFeed: true }
      : null,
  );
  useUsagePlace(true);
  return <Text>{wantsPlay ? 'video playing' : 'video paused'}</Text>;
}
function Listen() {
  const { play } = usePlayer();
  return (
    <Pressable onPress={() => play('a', true)}>
      <Text>listen</Text>
    </Pressable>
  );
}
function Used() {
  return <Text>{`used ${useUsage().usedSec}`}</Text>;
}

const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>
      <PlayerProvider>
        <UsageProvider>{children}</UsageProvider>
      </PlayerProvider>
    </I18nextProvider>
  </QueryClientProvider>
);

const pass = (sec: number) =>
  act(() => jest.advanceTimersByTimeAsync(sec * 1000));
const open = () => screen.queryByText("That's your 10 minutes.");
const choose = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await pass(0);
};
async function show(ui: ReactElement) {
  const view = await render(ui, { wrapper: Providers });
  await pass(1);
  return view;
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 9, 16, 12, 0, 0) });
  jest.clearAllMocks();
  native.replace(null);
  limitSec = 600;
  base = 0;
  totals = new Map();
  startDay = new Date().getDate();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  jest.mocked(http).mockImplementation((async (
    path: string,
    init?: { body?: string },
  ) => {
    if (path === '/content/a') return episode;
    if (path === '/usage/heartbeat') {
      const body = JSON.parse(init?.body ?? '{}') as HeartbeatRequest;
      if (body.surface === 'feed' || body.fromFeed)
        totals.set(body.clientSessionId, body.activeSeconds);
      return answer();
    }
    if (path === '/usage/today') return answer();
    return undefined;
  }) as typeof http);
});
afterEach(async () => {
  // Unmounting ends the sessions; their heartbeats must land in this test.
  await cleanup();
  await pass(1);
  client.clear();
});

it('shows the minutes left, rounded up, and "Time\'s up" at zero', async () => {
  await render(<MinutesLeft />);
  expect(screen.queryByText(/min left|Time's up/)).toBeNull();

  await show(<FeedTab />);
  expect(screen.getByText('10 min left')).toBeOnTheScreen();
  await pass(61);
  expect(screen.getByText('9 min left')).toBeOnTheScreen();
  await pass(480);
  expect(screen.getByText('1 min left')).toBeOnTheScreen();
  await pass(59);
  expect(screen.getByText("Time's up")).toBeOnTheScreen();
});

it('opens at the limit, and at once after a restart over it', async () => {
  base = 595;
  await show(<FeedTab />);
  expect(open()).toBeNull();
  await pass(5);
  expect(open()).toBeOnTheScreen();
  expect(
    screen.getByText('The rest can wait. Go live a little.'),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole('button', { name: 'Remind me in 1 min' }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole('button', { name: 'Remind me in 5 min' }),
  ).toBeOnTheScreen();
});

it('opens at once on launch when already over the limit', async () => {
  base = 700;
  await show(<FeedTab />);
  expect(open()).toBeOnTheScreen();
});

it('returns after 1 min of more counted feed time', async () => {
  base = 600;
  await show(<FeedTab />);
  await choose('Remind me in 1 min');
  expect(open()).toBeNull();
  await pass(55);
  expect(open()).toBeNull();
  await pass(10);
  expect(open()).toBeOnTheScreen();
});

it('returns after 5 min of more counted feed time', async () => {
  base = 600;
  await show(<FeedTab />);
  await choose('Remind me in 5 min');
  await pass(290);
  expect(open()).toBeNull();
  await pass(15);
  expect(open()).toBeOnTheScreen();
});

it('takes Android back as 1 min, and nothing else closes it', async () => {
  base = 600;
  await show(<FeedTab />);
  await act(async () =>
    screen.getByTestId('limit-popup').props.onRequestClose(),
  );
  await pass(0);
  expect(open()).toBeNull();
  await pass(70);
  expect(open()).toBeOnTheScreen();
  await pass(600);
  expect(open()).toBeOnTheScreen();
});

it('opens over a Reader opened from the feed, never over one from the Library', async () => {
  base = 600;
  const view = await show(<ReaderScreen fromFeed={false} />);
  await pass(5);
  expect(open()).toBeNull();

  await view.rerender(<ReaderScreen fromFeed />);
  await pass(1);
  expect(open()).toBeOnTheScreen();
});

it('pauses a video for good, and counts nothing meanwhile', async () => {
  base = 590;
  await show(
    <>
      <VideoScreen />
      <Used />
    </>,
  );
  expect(screen.getByText('video playing')).toBeOnTheScreen();
  await pass(10);
  expect(open()).toBeOnTheScreen();
  expect(screen.getByText('video paused')).toBeOnTheScreen();
  const frozen = screen.getByText(/^used /).props.children;
  await pass(30);
  expect(screen.getByText(/^used /).props.children).toBe(frozen);

  await choose('Remind me in 5 min');
  expect(screen.getByText('video paused')).toBeOnTheScreen();
});

it('lets audio play on and count, and opens on the next return to the feed', async () => {
  base = 595;
  const listening = (
    <>
      <Listen />
      <Used />
    </>
  );
  const view = await show(listening);
  await fireEvent.press(screen.getByText('listen'));
  await pass(1);
  await act(async () => {
    Object.assign(native, { isLoaded: true, duration: 7200, playing: true });
    native.emit();
  });
  // Due on a screen the limit does not reach: nothing opens.
  await pass(10);
  expect(open()).toBeNull();

  await view.rerender(
    <>
      <FeedTab />
      {listening}
    </>,
  );
  await pass(1);
  expect(open()).toBeOnTheScreen();
  const used = () => Number(screen.getByText(/^used /).props.children.slice(5));
  const before = used();
  await pass(30);
  expect(native.playing).toBe(true);
  expect(used() - before).toBeGreaterThanOrEqual(29);
});

it('is cancelled by a raised limit that puts the user under it', async () => {
  base = 600;
  await show(<FeedTab />);
  expect(open()).toBeOnTheScreen();

  limitSec = 1800;
  await act(() => client.invalidateQueries({ queryKey: ['/usage/today'] }));
  await pass(1);
  expect(open()).toBeNull();
});

it('is cancelled by a new local date', async () => {
  jest.setSystemTime(new Date(2026, 9, 16, 23, 59, 50));
  base = 595;
  await show(<FeedTab />);
  await pass(5);
  expect(open()).toBeOnTheScreen();

  await pass(15);
  expect(open()).toBeNull();
});
