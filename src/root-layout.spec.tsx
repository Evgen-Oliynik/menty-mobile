import { useQuery, useQueryClient } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react-native';
import { useFonts } from 'expo-font';
import { renderRouter } from 'expo-router/testing-library';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Text } from 'react-native';

import { onSessionReplaced } from './api/http';
import { bootstrapSession } from './api/bootstrap';
import RootLayout from './app/_layout';

jest.mock('./api/bootstrap', () => {
  const bootstrapSession = jest.fn();
  const { useQuery } = jest.requireActual('@tanstack/react-query');
  return {
    bootstrapSession,
    useBootstrap: () =>
      useQuery({
        queryKey: ['bootstrap'],
        queryFn: bootstrapSession,
        retry: false,
      }),
  };
});

jest.mock('./api/http', () => ({ onSessionReplaced: jest.fn(() => () => {}) }));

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
const bootstrap = jest.mocked(bootstrapSession);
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
  beforeEach(() => {
    jest.mocked(SplashScreen.hide).mockClear();
    fontState.mockReturnValue([true, null]);
    bootstrap.mockReset().mockResolvedValue(true);
    mountedFetch.mockReset().mockResolvedValue('data');
  });

  it.each([
    ['the fonts load', () => fontState.mockReturnValue([false, null])],
    [
      'the session starts',
      () => bootstrap.mockReturnValue(new Promise<true>(() => {})),
    ],
  ])('shows the splash while %s', async (_, hold) => {
    hold();

    await open();

    expect(screen.getByTestId('splash')).toBeTruthy();
    expect(screen.queryByTestId('home')).toBeNull();
    expect(SplashScreen.hide).toHaveBeenCalled();
    expect(bootstrap).toHaveBeenCalled();
  });

  it.each([
    ['everything is ready', () => {}],
    [
      'the fonts failed to load',
      () => fontState.mockReturnValue([false, new Error('no font')]),
    ],
    [
      'the session failed to start',
      () => bootstrap.mockRejectedValue(new Error('offline')),
    ],
  ])('opens the app when %s', async (_, arrange) => {
    arrange();

    await open();

    expect(await screen.findByTestId('home')).toBeTruthy();
    expect(screen.queryByTestId('splash')).toBeNull();
  });

  it('leaves the splash after 15 seconds of a stalled launch', async () => {
    bootstrap.mockReturnValue(new Promise<true>(() => {}));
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
    expect(bootstrap).toHaveBeenCalledTimes(2);
  });
});
