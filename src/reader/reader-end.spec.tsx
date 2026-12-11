import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import * as WebBrowser from 'expo-web-browser';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { getFeedControllerTodayQueryKey } from '../api/generated/endpoints';
import type { ContentResponse, FeedCard } from '../api/generated/model';
import { ApiError, http } from '../api/http';
import ReaderRoute from '../app/reader/[contentItemId]';
import { findCard } from '../feed/card-actions';
import { SEEN_SEND_MS } from '../feed/seen-queue';
import { i18n } from '../i18n';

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

const request = jest.mocked(http);
const browser = jest.mocked(WebBrowser.openBrowserAsync);
let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </QueryClientProvider>
);

const article: ContentResponse = {
  author: null,
  blocks: [{ type: 'paragraph', spans: [{ text: 'The last line.' }] }],
  canonicalUrl: 'https://example.com/ritual',
  contentItemId: 'a1',
  format: 'read',
  playback: null,
  playerKind: 'reader',
  positionSec: 0,
  fullText: true,
  imageUrl: null,
  lengthSec: 180,
  publishedAt: '2026-10-09T12:00:00.000Z',
  source: { key: 'medium', name: 'Medium', iconUrl: null },
  title: 'A simple ritual',
};

const card: FeedCard = {
  author: null,
  canonicalUrl: article.canonicalUrl,
  contentItemId: 'a1',
  format: 'read',
  fullText: true,
  imageUrl: null,
  lengthSec: 180,
  playerKind: 'reader',
  positionSec: 0,
  position: 0,
  publishedAt: article.publishedAt,
  reason: 'Why',
  saved: false,
  source: article.source,
  state: 'seen',
  summary: null,
  title: article.title,
  topic: { slug: 'sleep', name: 'Sleep' },
};

/** What the fake server has. */
let content: ContentResponse;
let items: FeedCard[];
/** What an action fails with. */
let failure: ApiError | undefined;
/** The writes it was asked for, as "METHOD path". */
let calls: string[];
let seenBatches: string[][];

async function fakeServer(path: string, init: RequestInit = {}) {
  const method = init.method ?? 'GET';
  if (path === '/content/a1') return content;
  if (path === '/settings') return { readerTextScale: 1 };
  if (path === '/feed/today') return { status: 'ready', items };
  if (path === '/feed/today/seen') {
    seenBatches.push(JSON.parse(init.body as string).contentItemIds);
    return undefined;
  }
  calls.push(`${method} ${path}`);
  if (!path.endsWith('/done')) return undefined;
  if (failure) throw failure;
  return { ...card, state: method === 'PUT' ? 'done' : 'seen' };
}

const wait = (ms = 100) => act(() => jest.advanceTimersByTimeAsync(ms));

async function open() {
  await renderRouter(
    { 'reader/[contentItemId]': ReaderRoute, index: () => <Text>Home</Text> },
    { initialUrl: '/reader/a1', wrapper: Providers },
  );
  await wait();
}

const press = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await wait();
};

const cached = () => findCard(client, 'a1');
const button = (name: string) => screen.queryByRole('button', { name });

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  content = article;
  items = [card];
  failure = undefined;
  calls = [];
  seenBatches = [];
  browser.mockClear();
  request.mockReset();
  request.mockImplementation(fakeServer as typeof http);
  // As the Feed screen left it.
  client.setQueryData(getFeedControllerTodayQueryKey(), {
    status: 'ready',
    items,
  });
});

afterEach(() => client.clear());

it('ends the article', async () => {
  await open();

  expect(
    screen.getByRole('header', { name: "That's the whole piece." }),
  ).toBeOnTheScreen();
  expect(screen.getByText('3 minutes, well spent.')).toBeOnTheScreen();
  expect(button('Mark as done')).toBeOnTheScreen();
});

it('says "Well spent." without a length', async () => {
  content = { ...article, lengthSec: null };
  await open();

  expect(screen.getByText('Well spent.')).toBeOnTheScreen();
});

it('marks the item done in the feed cache, and undoes it', async () => {
  await open();

  await press('Mark as done');
  expect(cached()?.state).toBe('done');
  expect(button('Mark as done')).toBeNull();

  await press('Done');
  expect(cached()?.state).toBe('seen');
  expect(button('Mark as done')).toBeOnTheScreen();
  expect(calls).toEqual([
    'PUT /feed/today/items/a1/done',
    'DELETE /feed/today/items/a1/done',
  ]);
});

it('hides the button when the item left today’s feed', async () => {
  failure = new ApiError(404, 'not_found', 'Not in the feed');
  await open();

  await press('Mark as done');

  expect(button('Mark as done')).toBeNull();
  expect(button('Done')).toBeNull();
  expect(cached()?.state).toBe('seen');
  expect(screen.getByText('3 minutes, well spent.')).toBeOnTheScreen();
  expect(screen.getByRole('link', { name: /Open original on/ })).toBeTruthy();
  expect(screen.queryByText(/That didn't work/)).toBeNull();
});

it('has no button for an item that is not in today’s feed', async () => {
  client.removeQueries();
  items = [];
  await open();

  expect(button('Mark as done')).toBeNull();
  expect(screen.getByText('3 minutes, well spent.')).toBeOnTheScreen();
});

it('says so and keeps the button when Done fails', async () => {
  failure = new ApiError(500, 'internal_error', 'Broken');
  await open();

  await press('Mark as done');

  expect(cached()?.state).toBe('seen');
  expect(button('Mark as done')).toBeOnTheScreen();
  expect(
    screen.getByText("That didn't work. Your change was undone."),
  ).toBeOnTheScreen();
});

it('opens the original', async () => {
  await open();

  await fireEvent.press(
    screen.getByRole('link', { name: /Open original on Medium/ }),
  );

  expect(browser).toHaveBeenCalledWith('https://example.com/ritual');
  expect(calls).toEqual(['POST /feed/today/items/a1/open-original']);
});

it('leaves only Done under an excerpt', async () => {
  content = { ...article, fullText: false };
  await open();

  expect(button('Mark as done')).toBeOnTheScreen();
  expect(screen.queryByText("That's the whole piece.")).toBeNull();
  expect(screen.queryByRole('link', { name: /Open original on/ })).toBeNull();
});

it('marks the item seen when opened', async () => {
  items = [{ ...card, state: 'unseen' }];
  client.setQueryData(getFeedControllerTodayQueryKey(), {
    status: 'ready',
    items,
  });
  await open();

  await wait(SEEN_SEND_MS);

  expect(seenBatches).toEqual([['a1']]);
  expect(cached()?.state).toBe('seen');
});
