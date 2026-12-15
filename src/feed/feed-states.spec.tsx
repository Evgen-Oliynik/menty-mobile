import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { AppState, type AppStateStatus, Text } from 'react-native';

import type { feedControllerToday } from '../api/generated/endpoints';
import type { FeedCard } from '../api/generated/model';
import { http } from '../api/http';
import FeedTab from '../app/(tabs)/feed';
import { i18n } from '../i18n';
import { PlayerProvider } from '../player/player';

// The header avatar asks who this is; these specs count requests.
jest.mock('../auth/use-me', () => ({
  ...jest.requireActual('../auth/use-me'),
  useMe: () => ({ data: undefined }),
}));

jest.mock('../api/http', () => ({
  ...jest.requireActual('../api/http'),
  http: jest.fn(),
}));

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageTag: 'en-GB', languageCode: 'en' }],
}));

const request = jest.mocked(http);
let client: QueryClient;
let appStateListeners: Set<(state: AppStateStatus) => void>;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>
      <PlayerProvider>{children}</PlayerProvider>
    </I18nextProvider>
  </QueryClientProvider>
);
const Talk = () => <Text>talk tab</Text>;

type Feed = Awaited<ReturnType<typeof feedControllerToday>>;

// Built from wall-clock parts, so the suite passes in any time zone.
const at = (day: number, hours: number, minutes = 0) =>
  new Date(2026, 9, day, hours, minutes);

const card: FeedCard = {
  author: null,
  canonicalUrl: 'https://example.com/r',
  contentItemId: 'r',
  format: 'read',
  fullText: true,
  imageUrl: null,
  lengthSec: 720,
  playerKind: 'reader',
  positionSec: 0,
  position: 0,
  publishedAt: null,
  reason: 'Why r',
  saved: false,
  source: { key: 'src', name: 'The Source', iconUrl: null },
  // No impression is sent for it, so the requests counted are the feed's.
  state: 'seen',
  summary: null,
  title: 'Title r',
  topic: null,
};
const ready: Feed = {
  status: 'ready',
  localDate: '2026-10-16',
  deliveryTime: '20:30',
  nextDeliversAt: at(17, 20, 30).toISOString(),
  items: [card],
};
const waiting: Feed = {
  status: 'waiting',
  localDate: '2026-10-16',
  deliveryTime: '20:30',
  deliversAt: at(16, 20, 30).toISOString(),
};
const building: Feed = {
  status: 'building',
  retryAfterSec: 5,
};

const advance = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

async function open() {
  await renderRouter(
    { '(tabs)/feed': FeedTab, '(tabs)/talk': Talk },
    { initialUrl: '/feed', wrapper: Providers },
  );
  // The request, then the list's own layout pass.
  await advance(100);
  await advance(100);
}

const appState = (state: AppStateStatus) =>
  act(async () => appStateListeners.forEach((listener) => listener(state)));

async function scrollTo(y: number) {
  await fireEvent.scroll(screen.getByTestId('feed-list'), {
    nativeEvent: {
      contentOffset: { x: 0, y },
      contentSize: { width: 400, height: 3000 },
      layoutMeasurement: { width: 400, height: 900 },
    },
  });
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  request.mockReset();
  appStateListeners = new Set();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appStateListeners.add(listener);
    return { remove: () => appStateListeners.delete(listener) } as never;
  });
  jest.useFakeTimers({ now: at(16, 21) });
});
afterEach(() => {
  client.clear();
  jest.restoreAllMocks();
});

describe('building', () => {
  it('says the feed is being put together', async () => {
    request.mockResolvedValue(building);
    await open();
    expect(screen.getByText('Putting your feed together…')).toBeTruthy();
    expect(screen.getByRole('header', { name: "Today's feed" })).toBeTruthy();
    expect(screen.getByText('Friday 16 October')).toBeTruthy();
  });

  it('asks again after retryAfterSec until the status changes', async () => {
    request.mockResolvedValue(building);
    await open();
    expect(request).toHaveBeenCalledTimes(1);

    await advance(5000);
    expect(request).toHaveBeenCalledTimes(2);

    request.mockResolvedValue(ready);
    await advance(5000);
    await advance(100);
    expect(screen.getByText('Title r')).toBeTruthy();
    expect(request).toHaveBeenCalledTimes(3);

    await advance(60_000);
    expect(request).toHaveBeenCalledTimes(3);
  });
});

it('shows the waiting card before the delivery time', async () => {
  jest.setSystemTime(at(16, 18, 15));
  request.mockResolvedValue(waiting);
  await open();
  expect(screen.getByText('In 2 h 15 min')).toBeTruthy();
  expect(screen.getByText('Your feed arrives at 20:30.')).toBeTruthy();
});

it('offers a Retry when the request fails', async () => {
  request.mockRejectedValue(new TypeError('offline'));
  await open();
  // The retries back off before the query gives up.
  await advance(10_000);
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.getByText("Your feed didn't load.")).toBeTruthy();

  request.mockResolvedValue(ready);
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  await advance(100);
  await advance(100);
  expect(screen.getByText('Title r')).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('says there is nothing new when a ready feed is empty', async () => {
  request.mockResolvedValue({ ...ready, items: [] });
  await open();
  expect(screen.getByText('Nothing new today.')).toBeTruthy();
  expect(screen.getByText('Your next feed arrives at 20:30.')).toBeTruthy();
  expect(screen.queryByText("That's it for today.")).toBeNull();
});

describe('the end of the feed', () => {
  it('says when the next one comes', async () => {
    request.mockResolvedValue({
      ...ready,
      nextDeliversAt: at(17, 7, 5).toISOString(),
    });
    await open();
    expect(screen.getByText("That's it for today.")).toBeTruthy();
    expect(screen.getByText('Go live a little.')).toBeTruthy();
    expect(screen.getByText('Next feed tomorrow at 07:05')).toBeTruthy();
  });

  it('leads to Talk', async () => {
    request.mockResolvedValue(ready);
    await open();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Talk to Menty' }),
    );
    await advance(100);
    expect(screen.getByText('talk tab')).toBeTruthy();
  });

  it('is not shown under a filter with no cards', async () => {
    request.mockResolvedValue(ready);
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Watch' }));
    expect(screen.getByText('Nothing to watch today.')).toBeTruthy();
    expect(screen.queryByText("That's it for today.")).toBeNull();
  });
});

it('collapses the header once the title has scrolled away', async () => {
  request.mockResolvedValue(ready);
  await open();
  await fireEvent(
    screen.getByRole('header', { name: "Today's feed" }),
    'layout',
    { nativeEvent: { layout: { x: 0, y: 60, width: 400, height: 28 } } },
  );

  await scrollTo(50);
  expect(screen.queryByText('Fri, 16 Oct')).toBeNull();

  await scrollTo(120);
  expect(screen.getByText('Fri, 16 Oct')).toBeTruthy();
  // The header's own, and the pill's.
  expect(screen.getAllByRole('button', { name: 'Profile' })).toHaveLength(2);

  await scrollTo(0);
  expect(screen.queryByText('Fri, 16 Oct')).toBeNull();
});

describe('a stale feed', () => {
  it('is fetched again on a return to the app on a new day', async () => {
    request.mockResolvedValue(ready);
    await open();
    await appState('active');
    expect(request).toHaveBeenCalledTimes(1);

    // Before tomorrow's delivery, so only the date has changed.
    jest.setSystemTime(at(17, 9));
    await appState('background');
    expect(request).toHaveBeenCalledTimes(1);
    await appState('active');
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('is fetched again on a return after the delivery passed', async () => {
    jest.setSystemTime(at(16, 20));
    request.mockResolvedValue(waiting);
    await open();
    jest.setSystemTime(at(16, 20, 31));
    await appState('active');
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('is fetched again when the next delivery passes in view', async () => {
    jest.setSystemTime(at(17, 20, 29));
    request.mockResolvedValue(ready);
    await open();
    expect(request).toHaveBeenCalledTimes(1);
    await advance(60_000);
    expect(request).toHaveBeenCalledTimes(2);
  });
});
