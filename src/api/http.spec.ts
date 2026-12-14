import { QueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';

import { meControllerGet } from './generated/endpoints';
import { ApiError, http, onSessionReplaced, REQUEST_TIMEOUT_MS } from './http';
import { loadTokens, saveTokens } from './token-store';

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
  getLocales: () => [{ languageTag: 'en-US-u-hc-h23-ca-gregory' }],
}));

const reply = (status: number, body?: object) =>
  ({
    ok: status < 300,
    status,
    text: async () => (body ? JSON.stringify(body) : ''),
  }) as Response;

const failure = (status: number, code: string) =>
  reply(status, { statusCode: status, code, message: code });

const old = { accessToken: 'access-1', refreshToken: 'refresh-1' };
const next = { accessToken: 'access-2', refreshToken: 'refresh-2' };
const anonymous = { accessToken: 'access-new', refreshToken: 'refresh-new' };

type Handler = (token: string | null) => Response | Promise<Response>;

const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();

/** Answers each path with its handler, given the bearer token sent. */
const api = (routes: Record<string, Handler>) =>
  fetchMock.mockImplementation(async (url, init) => {
    const path = url.replace('http://api.test', '');
    const header = new Headers(init.headers).get('Authorization');
    return routes[path](header?.replace('Bearer ', '') ?? null);
  });

const calls = (path: string) =>
  fetchMock.mock.calls.filter(([url]) => url === `http://api.test${path}`);

/** `/me` accepts every token but the first access token. */
const me: Handler = (token) =>
  token === old.accessToken
    ? failure(401, 'unauthorized')
    : reply(200, { id: token });

beforeAll(() => {
  process.env.EXPO_PUBLIC_API_URL = 'http://api.test/';
  globalThis.fetch = fetchMock as typeof fetch;
});

beforeEach(async () => {
  fetchMock.mockReset();
  await SecureStore.deleteItemAsync('menty.tokens');
});

describe('http', () => {
  it('sends the access token and returns the body', async () => {
    await saveTokens(next);
    api({ '/me': me });

    await expect(meControllerGet()).resolves.toEqual({ id: 'access-2' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('aborts a request that never answers, like an offline one', async () => {
    jest.useFakeTimers();
    try {
      await saveTokens(next);
      fetchMock.mockImplementation(
        (_url, init) =>
          new Promise((_, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(new TypeError('Network request failed')),
            );
          }),
      );
      const result = meControllerGet();
      const settled = expect(result).rejects.toBeInstanceOf(TypeError);

      await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);

      await settled;
    } finally {
      jest.useRealTimers();
    }
  });

  it('aborts a request whose body never arrives, like an offline one', async () => {
    jest.useFakeTimers();
    try {
      await saveTokens(next);
      fetchMock.mockImplementation(
        async (_url, init) =>
          ({
            ok: true,
            status: 200,
            text: () =>
              new Promise<string>((_, reject) => {
                init.signal?.addEventListener('abort', () =>
                  reject(new TypeError('Network request failed')),
                );
              }),
          }) as Response,
      );
      const settled =
        expect(meControllerGet()).rejects.toBeInstanceOf(TypeError);

      await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1);
      expect(fetchMock.mock.calls[0][1].signal?.aborted).toBe(false);
      await jest.advanceTimersByTimeAsync(1);

      await settled;
    } finally {
      jest.useRealTimers();
    }
  });

  it('signs in anonymously, once, when there are no tokens', async () => {
    api({
      '/auth/anonymous': () => reply(201, { ...anonymous, user: {} }),
      '/me': me,
    });

    await Promise.all([meControllerGet(), meControllerGet()]);

    expect(calls('/auth/anonymous')).toHaveLength(1);
    expect(JSON.parse(calls('/auth/anonymous')[0][1].body as string)).toEqual({
      platform: 'ios',
      appVersion: expect.any(String),
      osVersion: expect.any(String),
      timezone: 'Europe/Kyiv',
      locale: 'en-US',
    });
    await expect(loadTokens()).resolves.toEqual(anonymous);
  });

  it('refreshes once on a 401 and retries the request', async () => {
    await saveTokens(old);
    api({ '/me': me, '/auth/refresh': () => reply(200, next) });

    await expect(meControllerGet()).resolves.toEqual({ id: 'access-2' });
    expect(calls('/me')).toHaveLength(2);
    expect(calls('/auth/refresh')).toHaveLength(1);
    expect(JSON.parse(calls('/auth/refresh')[0][1].body as string)).toEqual({
      refreshToken: 'refresh-1',
    });
    await expect(loadTokens()).resolves.toEqual(next);
  });

  it('sends the token to a sign-in, and renews an expired one there', async () => {
    await saveTokens(old);
    api({
      '/auth/google': (token) =>
        token === old.accessToken
          ? failure(401, 'unauthorized')
          : reply(200, { id: token }),
      '/auth/refresh': () => reply(200, next),
    });

    await expect(http('/auth/google', { method: 'POST' })).resolves.toEqual({
      id: 'access-2',
    });
    expect(calls('/auth/refresh')).toHaveLength(1);
  });

  it('does not refresh for a 401 that is not about the token', async () => {
    await saveTokens(old);
    api({ '/auth/email/verify': () => failure(401, 'invalid_code') });

    await expect(
      http('/auth/email/verify', { method: 'POST' }),
    ).rejects.toMatchObject({ code: 'invalid_code' });
    expect(calls('/auth/email/verify')).toHaveLength(1);
  });

  it('gives up when the retry is rejected too', async () => {
    await saveTokens(old);
    api({
      '/me': () => failure(401, 'unauthorized'),
      '/auth/refresh': () => reply(200, next),
    });

    await expect(meControllerGet()).rejects.toMatchObject({
      statusCode: 401,
      code: 'unauthorized',
    });
    expect(calls('/me')).toHaveLength(2);
    expect(calls('/auth/refresh')).toHaveLength(1);
  });

  it('shares one refresh between concurrent requests', async () => {
    await saveTokens(old);
    api({ '/me': me, '/auth/refresh': () => reply(200, next) });

    await Promise.all([meControllerGet(), meControllerGet()]);

    expect(calls('/auth/refresh')).toHaveLength(1);
    expect(calls('/me')).toHaveLength(4);
  });

  it('does not refresh again for a 401 that arrives after a refresh', async () => {
    await saveTokens(old);
    let answerLate = () => {};
    let first = true;
    api({
      '/me': (token) => {
        if (token !== old.accessToken || !first) return me(token);
        first = false;
        return new Promise((resolve) => {
          answerLate = () => resolve(failure(401, 'unauthorized'));
        });
      },
      '/auth/refresh': () => reply(200, next),
    });

    const slow = meControllerGet();
    await meControllerGet();
    answerLate();
    await slow;

    expect(calls('/auth/refresh')).toHaveLength(1);
  });

  it.each(['refresh_token_reused', 'invalid_refresh_token'])(
    'clears the tokens and signs in again on %s',
    async (code) => {
      await saveTokens(old);
      api({
        '/me': me,
        '/auth/refresh': () => failure(401, code),
        '/auth/anonymous': () => reply(201, { ...anonymous, user: {} }),
      });
      jest.mocked(SecureStore.deleteItemAsync).mockClear();

      await expect(meControllerGet()).resolves.toEqual({ id: 'access-new' });
      expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
      await expect(loadTokens()).resolves.toEqual(anonymous);
    },
  );

  it('keeps no tokens if signing in again fails', async () => {
    await saveTokens(old);
    api({
      '/me': me,
      '/auth/refresh': () => failure(401, 'refresh_token_reused'),
      '/auth/anonymous': () => failure(429, 'too_many_requests'),
    });

    await expect(meControllerGet()).rejects.toThrow(ApiError);
    await expect(loadTokens()).resolves.toBeNull();
  });

  it('keeps the tokens when a refresh fails for another reason', async () => {
    await saveTokens(old);
    api({
      '/me': me,
      '/auth/refresh': () => {
        throw new TypeError('Network request failed');
      },
    });

    await expect(meControllerGet()).rejects.toThrow('Network request failed');
    await expect(loadTokens()).resolves.toEqual(old);
    expect(calls('/auth/anonymous')).toHaveLength(0);
  });
});

describe('session replacement', () => {
  const cacheMe = () => {
    const client = new QueryClient();
    client.setQueryData(['me'], { id: 'old-user' });
    const stop = onSessionReplaced(() => client.clear());
    return { client, stop };
  };

  it('tells subscribers, so cached /me data can go', async () => {
    await saveTokens(old);
    api({
      '/me': me,
      '/auth/refresh': () => failure(401, 'refresh_token_reused'),
      '/auth/anonymous': () => reply(201, { ...anonymous, user: {} }),
    });
    const { client, stop } = cacheMe();

    await meControllerGet();
    stop();

    expect(client.getQueryData(['me'])).toBeUndefined();
  });

  it('keeps cached data after a normal refresh', async () => {
    await saveTokens(old);
    api({ '/me': me, '/auth/refresh': () => reply(200, next) });
    const { client, stop } = cacheMe();

    await meControllerGet();
    stop();

    expect(client.getQueryData(['me'])).toEqual({ id: 'old-user' });
  });

  it('stays quiet when signing in again fails', async () => {
    await saveTokens(old);
    api({
      '/me': me,
      '/auth/refresh': () => failure(401, 'refresh_token_reused'),
      '/auth/anonymous': () => failure(429, 'too_many_requests'),
    });
    const listener = jest.fn();
    const stop = onSessionReplaced(listener);

    await expect(meControllerGet()).rejects.toThrow(ApiError);
    stop();

    expect(listener).not.toHaveBeenCalled();
  });
});
