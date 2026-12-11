import { useQuery, useQueryClient } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { useFonts } from 'expo-font';
import { renderRouter } from 'expo-router/testing-library';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Text } from 'react-native';

import { onSessionReplaced } from './api/http';
import RootLayout from './app/_layout';

jest.mock('./api/http', () => ({
  ...jest.requireActual('./api/http'),
  onSessionReplaced: jest.fn(() => () => {}),
}));

jest.mock('expo-secure-store', () => {
  const items = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => items.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      items.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      items.delete(key);
    }),
  };
});

jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: 'Europe/Kyiv' }],
  getLocales: () => [{ languageTag: 'en-US' }],
}));

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: jest.fn(),
}));

jest.mock('expo-splash-screen', () => ({
  ...jest.requireActual('expo-splash-screen'),
  preventAutoHideAsync: jest.fn(),
  hide: jest.fn(),
}));

const fontState = jest.mocked(useFonts);
const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();

const reply = (status: number, body: object) =>
  ({
    ok: status < 300,
    status,
    text: async () => JSON.stringify(body),
  }) as Response;

/** A server that answers the launch requests. */
const serverAnswers = () =>
  fetchMock.mockImplementation(async (url) =>
    url.endsWith('/auth/anonymous')
      ? reply(201, { accessToken: 'a', refreshToken: 'r', user: {} })
      : reply(200, { id: 'id', timezone: 'Europe/Kyiv' }),
  );

/** A network that never answers, but fails the request once it is aborted. */
const networkStalls = () =>
  fetchMock.mockImplementation(
    (_url, init) =>
      new Promise((_, reject) => {
        init.signal?.addEventListener('abort', () =>
          reject(new TypeError('Network request failed')),
        );
      }),
  );

const mountedFetch = jest.fn();
let cache: ReturnType<typeof useQueryClient>;
const Home = () => {
  const client = useQueryClient();
  useEffect(() => {
    cache = client;
  }, [client]);
  useQuery({ queryKey: ['mounted'], queryFn: mountedFetch, retry: false });
  return <Text testID="home" />;
};
const open = () => renderRouter({ _layout: RootLayout, index: Home });

describe('root layout', () => {
  beforeEach(async () => {
    jest.mocked(SplashScreen.hide).mockClear();
    fontState.mockReturnValue([true, null]);
    process.env.EXPO_PUBLIC_API_URL = 'http://api.test';
    globalThis.fetch = fetchMock as typeof fetch;
    fetchMock.mockReset();
    serverAnswers();
    await SecureStore.deleteItemAsync('menty.tokens');
    mountedFetch.mockReset().mockResolvedValue('data');
  });

  // A stalled sign-in is shared by the next request until its own timeout
  // aborts it: let it, so one test does not leak into the next. The splash
  // gives way after 15 s, and the usage request it then lets start stalls too.
  afterEach(async () => {
    for (let i = 0; i < 4; i++) {
      await act(() => jest.advanceTimersByTimeAsync(25_000));
    }
  });

  it.each([
    ['the fonts load', () => fontState.mockReturnValue([false, null])],
    ['the session starts', networkStalls],
  ])('shows the splash while %s', async (_, hold) => {
    hold();

    await open();

    expect(screen.getByTestId('splash')).toBeTruthy();
    expect(screen.queryByTestId('home')).toBeNull();
    expect(SplashScreen.hide).toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalled();
  });

  it.each([
    ['everything is ready', () => {}],
    [
      'the fonts failed to load',
      () => fontState.mockReturnValue([false, new Error('no font')]),
    ],
    [
      'the session failed to start',
      () => fetchMock.mockRejectedValue(new TypeError('offline')),
    ],
  ])('opens the app when %s', async (_, arrange) => {
    arrange();

    await open();
    // A failed launch request is tried once more, after a second.
    await act(() => jest.advanceTimersByTimeAsync(1_000));

    expect(await screen.findByTestId('home')).toBeTruthy();
    expect(screen.queryByTestId('splash')).toBeNull();
  });

  it('leaves the splash after 15 seconds of a stalled launch', async () => {
    networkStalls();
    await open();
    expect(screen.getByTestId('splash')).toBeTruthy();

    await act(() => jest.advanceTimersByTimeAsync(15_000));

    expect(await screen.findByTestId('home')).toBeTruthy();
    expect(screen.queryByTestId('splash')).toBeNull();
  });

  it('clears the query cache when the session is replaced', async () => {
    await open();
    await screen.findByTestId('home');
    cache.setQueryData(['me'], { id: 'old-user' });
    const replaced = jest.mocked(onSessionReplaced).mock.lastCall![0];

    await act(async () => replaced());

    expect(cache.getQueryData(['me'])).toBeUndefined();
  });

  it('fetches the mounted queries again when the session is replaced', async () => {
    await open();
    await screen.findByTestId('home');
    await waitFor(() => expect(mountedFetch).toHaveBeenCalledTimes(1));
    const replaced = jest.mocked(onSessionReplaced).mock.lastCall![0];

    await act(async () => replaced());

    await waitFor(() => expect(mountedFetch).toHaveBeenCalledTimes(2));
    // The sign-in, then the launch requests (the session's and the usage
    // clock's) once more.
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
