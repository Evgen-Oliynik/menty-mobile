import { QueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';

import { loadTokens, saveTokens } from '../api/token-store';
import { signOut } from './start-over';

jest.mock('expo-router', () => ({
  router: {
    canDismiss: jest.fn(() => true),
    dismissAll: jest.fn(),
    replace: jest.fn(),
  },
}));

jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: 'Europe/Kyiv' }],
  getLocales: () => [{ languageTag: 'en-US' }],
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

const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();
const reply = (status: number, body: object) =>
  ({
    ok: status < 300,
    status,
    text: async () => JSON.stringify(body),
  }) as Response;

const old = { accessToken: 'old-a', refreshToken: 'old-r' };
const fresh = { accessToken: 'new-a', refreshToken: 'new-r' };

beforeEach(async () => {
  jest.clearAllMocks();
  process.env.EXPO_PUBLIC_API_URL = 'http://api.test';
  globalThis.fetch = fetchMock as typeof fetch;
  await saveTokens(old);
});

const leave = async () => {
  const client = new QueryClient();
  client.setQueryData(['me'], { id: 'old-user' });
  const resetPlayer = jest.fn();
  await signOut(client, resetPlayer);
  expect(client.getQueryCache().getAll()).toHaveLength(0);
  expect(resetPlayer).toHaveBeenCalled();
  expect(router.dismissAll).toHaveBeenCalled();
  expect(router.replace).toHaveBeenCalledWith('/intro');
};

describe('sign out and start over', () => {
  it('starts over when the sign-out request fails', async () => {
    fetchMock.mockImplementation(async (url) =>
      url.endsWith('/auth/anonymous')
        ? reply(201, fresh)
        : reply(500, { code: 'internal' }),
    );

    await leave();

    expect(await loadTokens()).toEqual(fresh);
  });

  it('starts over offline, with no tokens left', async () => {
    fetchMock.mockRejectedValue(new TypeError('offline'));

    await leave();

    expect(await loadTokens()).toBeNull();
  });
});
