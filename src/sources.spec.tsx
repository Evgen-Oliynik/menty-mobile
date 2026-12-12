import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { ApiError, http } from './api/http';
import FeedTab from './app/(tabs)/feed';
import TabsLayout from './app/(tabs)/_layout';
import Sources from './app/sources';
import { i18n } from './i18n';
import { PlayerProvider } from './player/player';
import { FEED_REFETCH_MS, resetSourcesChange } from './sources/sources-change';

jest.mock('./api/http', () => ({
  ...jest.requireActual('./api/http'),
  http: jest.fn(),
}));

jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: 'Europe/Kyiv' }],
  getLocales: () => [{ languageTag: 'en-GB', languageCode: 'en' }],
}));

const request = jest.mocked(http);
let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>
      <PlayerProvider>{children}</PlayerProvider>
    </I18nextProvider>
  </QueryClientProvider>
);
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));

const stored = [
  { key: 'youtube', name: 'YouTube', iconUrl: null, enabled: true },
  { key: 'medium', name: 'Medium', iconUrl: null, enabled: true },
];
let server: typeof stored;
let putError: ApiError | undefined;
let putDelay = 0;

const puts = () =>
  request.mock.calls.filter(([, init]) => init?.method === 'PUT');
const feedCalls = () =>
  request.mock.calls.filter(([url]) => url === '/feed/today');

async function open() {
  await renderRouter(
    {
      _layout: () => <Stack screenOptions={{ headerShown: false }} />,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/feed': FeedTab,
      '(tabs)/calm': () => <Text>calm</Text>,
      '(tabs)/pulse': () => <Text>pulse</Text>,
      '(tabs)/talk': () => <Text>talk</Text>,
      sources: Sources,
    },
    { initialUrl: '/feed', wrapper: Providers },
  );
  await settle();
}

beforeEach(() => {
  resetSourcesChange();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  server = stored.map((s) => ({ ...s }));
  putError = undefined;
  putDelay = 0;
  request.mockReset();
  request.mockImplementation(async (url: string, init) => {
    if (url === '/feed/today') {
      return {
        status: 'waiting',
        deliversAt: '2099-10-16T17:30:00.000Z',
        deliveryTime: '20:30',
        localDate: '2026-10-16',
      };
    }
    if (init?.method === 'PUT') {
      if (putDelay) await new Promise((r) => setTimeout(r, putDelay));
      if (putError) throw putError;
      const key = String(url).split('/')[2];
      const enabled = JSON.parse(String(init.body)).enabled;
      server = server.map((s) => (s.key === key ? { ...s, enabled } : s));
      return server.find((s) => s.key === key);
    }
    if (url === '/sources') return { sources: server };
    throw new Error(`unexpected ${url}`);
  });
});
afterEach(async () => {
  client.clear();
  resetSourcesChange();
  await settle();
});

const goToSources = async () => {
  await act(async () => {
    router.push('/sources');
  });
  await settle();
};

describe('Sources', () => {
  it('lists each source with its switch and the intro', async () => {
    await open();
    await goToSources();
    expect(screen.getByRole('header', { name: 'Sources' })).toBeTruthy();
    expect(screen.getByText(/We never connect to your accounts/)).toBeTruthy();
    expect(screen.getByText('YouTube')).toBeTruthy();
    expect(screen.getByLabelText('Medium')).toHaveProp('value', true);
  });

  it('switches at once and calls PUT', async () => {
    putDelay = 500;
    await open();
    await goToSources();
    await fireEvent(screen.getByLabelText('Medium'), 'valueChange', false);
    await settle();
    expect(screen.getByLabelText('Medium')).toHaveProp('value', false);
    await act(() => jest.advanceTimersByTimeAsync(1000));
    expect(puts()).toHaveLength(1);
    expect(puts()[0]?.[0]).toBe('/sources/medium');
    expect(puts()[0]?.[1]?.body).toBe('{"enabled":false}');
    expect(screen.getByLabelText('Medium')).toHaveProp('value', false);
  });

  it('goes back with a message when the save fails', async () => {
    putError = new ApiError(500, 'internal', 'boom');
    await open();
    await goToSources();
    await fireEvent(screen.getByLabelText('Medium'), 'valueChange', false);
    await settle();
    expect(screen.getByLabelText('Medium')).toHaveProp('value', true);
    expect(
      screen.getByText("Couldn't save. Your change was undone."),
    ).toBeTruthy();
  });

  it('ends on the last of quick taps', async () => {
    putDelay = 300;
    await open();
    await goToSources();
    const medium = () => screen.getByLabelText('Medium');
    await fireEvent(medium(), 'valueChange', false);
    await fireEvent(medium(), 'valueChange', true);
    await fireEvent(medium(), 'valueChange', false);
    await act(() => jest.advanceTimersByTimeAsync(2000));
    expect(puts().map(([, init]) => init?.body)).toEqual([
      '{"enabled":false}',
      '{"enabled":true}',
      '{"enabled":false}',
    ]);
    expect(server[1]?.enabled).toBe(false);
    expect(medium()).toHaveProp('value', false);
  });

  it('tells the Feed, and refetches it 2 minutes after the last change', async () => {
    await open();
    expect(feedCalls()).toHaveLength(1);
    await goToSources();
    await fireEvent(screen.getByLabelText('Medium'), 'valueChange', false);
    await settle();
    await act(() => jest.advanceTimersByTimeAsync(FEED_REFETCH_MS - 10_000));
    await fireEvent(screen.getByLabelText('YouTube'), 'valueChange', false);
    await settle();
    await act(async () => {
      router.back();
    });
    await settle();
    expect(
      screen.getByText('Your feed will update in a couple of minutes.'),
    ).toBeTruthy();
    // 2 minutes after the first change, but not after the last.
    await act(() => jest.advanceTimersByTimeAsync(20_000));
    expect(feedCalls()).toHaveLength(1);
    await act(() => jest.advanceTimersByTimeAsync(FEED_REFETCH_MS));
    expect(feedCalls()).toHaveLength(2);
  });

  it('announces nothing and refetches nothing when every switch failed', async () => {
    putError = new ApiError(500, 'internal', 'boom');
    await open();
    await goToSources();
    await fireEvent(screen.getByLabelText('Medium'), 'valueChange', false);
    await settle();
    await act(async () => {
      router.back();
    });
    await settle();
    expect(screen.queryByText(/will update/)).toBeNull();
    await act(() => jest.advanceTimersByTimeAsync(FEED_REFETCH_MS * 2));
    expect(feedCalls()).toHaveLength(1);
  });

  it('announces and refetches when one switch succeeded among failures', async () => {
    putError = new ApiError(500, 'internal', 'boom');
    await open();
    await goToSources();
    await fireEvent(screen.getByLabelText('Medium'), 'valueChange', false);
    await settle();
    putError = undefined;
    await fireEvent(screen.getByLabelText('YouTube'), 'valueChange', false);
    await settle();
    await act(async () => {
      router.back();
    });
    await settle();
    expect(
      screen.getByText('Your feed will update in a couple of minutes.'),
    ).toBeTruthy();
    await act(() => jest.advanceTimersByTimeAsync(FEED_REFETCH_MS));
    expect(feedCalls()).toHaveLength(2);
  });

  it('shows no message after leaving without a change', async () => {
    await open();
    await goToSources();
    await act(async () => {
      router.back();
    });
    await settle();
    expect(screen.queryByText(/will update/)).toBeNull();
  });

  it('shows an error with a retry, like Settings', async () => {
    await open();
    request.mockImplementation(async (url: string) => {
      if (url === '/sources') throw new ApiError(500, 'internal', 'boom');
      return {};
    });
    await goToSources();
    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't load your sources. Try again.",
    );
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});
