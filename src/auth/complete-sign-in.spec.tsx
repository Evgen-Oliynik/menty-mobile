import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';

import type { ContentResponse } from '../api/generated/model';
import { http, onSessionReplaced } from '../api/http';
import { i18n } from '../i18n';
import { PlayerProvider, usePlayer } from '../player/player';
import { UsageProvider } from '../usage/usage-provider';
import { completeSignIn } from './complete-sign-in';

jest.mock('expo-audio');
jest.mock('expo-router', () => ({
  useIsFocused: () => true,
  router: { canDismiss: jest.fn(), dismissAll: jest.fn(), replace: jest.fn() },
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
}));
jest.mock('../api/http', () => ({
  ...jest.requireActual('../api/http'),
  http: jest.fn(),
}));

const native =
  jest.requireMock<typeof import('../../__mocks__/expo-audio')>(
    'expo-audio',
  ).player;

const item: ContentResponse = {
  author: null,
  blocks: [],
  canonicalUrl: 'https://example.com/a',
  contentItemId: 'a',
  format: 'listen',
  fullText: false,
  imageUrl: 'https://example.com/a.jpg',
  lengthSec: 720,
  playback: {
    type: 'audio',
    audioUrl: 'https://example.com/a.mp3',
    mime: 'audio/mpeg',
  },
  playerKind: 'listener',
  positionSec: 0,
  publishedAt: null,
  source: { key: 'src', name: 'The Source', iconUrl: null },
  title: 'Title a',
};

let client: QueryClient;
const seen = jest.fn<void, [ReturnType<typeof usePlayer>]>();
const player = () => seen.mock.lastCall![0];
let reads: number;

const Show = () => {
  seen(usePlayer());
  return null;
};
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>
      <PlayerProvider>
        <UsageProvider>{children}</UsageProvider>
      </PlayerProvider>
    </I18nextProvider>
  </QueryClientProvider>
);
const flush = () => act(() => jest.advanceTimersByTimeAsync(10));

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-16T18:00:00.000Z') });
  jest.clearAllMocks();
  native.replace(null);
  reads = 0;
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  jest.mocked(http).mockImplementation((async (path: string) => {
    if (path === '/usage/today') {
      reads++;
      return {
        localDate: '2026-10-16',
        feedLimit: { limitSec: 900, usedSec: 60 },
      };
    }
    if (path.endsWith('/progress')) return undefined;
    return item;
  }) as typeof http);
});
afterEach(() => client.clear());

it('resets the player and reads today again after a switched sign-in', async () => {
  // What `_layout` does for a replaced session.
  const stop = onSessionReplaced(() => void client.resetQueries());
  await render(<Show />, { wrapper: Providers });
  await flush();
  await act(async () => player().play('a', true));
  await act(async () => {
    native.isLoaded = true;
    native.duration = 720;
    native.emit();
  });
  await flush();
  expect(player().item?.contentItemId).toBe('a');
  expect(reads).toBe(1);

  await act(() =>
    completeSignIn(
      {
        accessToken: 'new-access',
        refreshToken: 'new-refresh',
        switched: true,
        user: {},
      } as never,
      client,
      jest.fn(),
    ),
  );
  await flush();

  expect(player().item).toBeUndefined();
  expect(reads).toBe(2);
  expect(router.replace).toHaveBeenCalledWith('/');
  stop();
});
