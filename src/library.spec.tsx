import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import * as WebBrowser from 'expo-web-browser';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { getLibraryControllerListQueryKey } from './api/generated/endpoints';
import type { FeedCard, LibraryItem } from './api/generated/model';
import { ApiError, http } from './api/http';
import FeedTab from './app/(tabs)/feed';
import TabsLayout from './app/(tabs)/_layout';
import LibraryScreen from './app/library';
import { i18n } from './i18n';
import { PlayerProvider } from './player/player';

jest.mock('./api/http', () => ({
  ...jest.requireActual('./api/http'),
  http: jest.fn(),
}));

jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: 'Europe/Kyiv' }],
  getLocales: () => [{ languageTag: 'en-GB', languageCode: 'en' }],
}));

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'dismiss' })),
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

const item = (id: string, rest: Partial<LibraryItem> = {}): LibraryItem => ({
  author: { name: `Author ${id}`, handle: null, avatarUrl: null },
  canonicalUrl: `https://example.com/${id}`,
  contentItemId: id,
  format: 'read',
  imageUrl: null,
  lengthSec: 600,
  playerKind: 'reader',
  savedAt: '2026-10-16T10:00:00.000Z',
  source: { key: 'src', name: 'The Source', iconUrl: null },
  title: `Title ${id}`,
  ...rest,
});

const feedCard = (id: string, saved: boolean): FeedCard =>
  ({
    author: null,
    canonicalUrl: `https://example.com/${id}`,
    contentItemId: id,
    format: 'read',
    fullText: true,
    imageUrl: null,
    lengthSec: 600,
    playerKind: 'reader',
    positionSec: 0,
    position: 0,
    publishedAt: '2026-10-09T12:00:00.000Z',
    reason: 'Why',
    saved,
    source: { key: 'src', name: 'The Source', iconUrl: null },
    state: 'seen',
    summary: null,
    title: `Card ${id}`,
    topic: { slug: 'sleep', name: 'Sleep' },
  }) as FeedCard;

let saved: LibraryItem[];
let feedSaved: boolean;
let failWith: ApiError | undefined;
const calls = () =>
  request.mock.calls
    .filter(([, init]) => init?.method && init.method !== 'GET')
    .map(([url, init]) => `${init?.method} ${url}`);

async function open(initialUrl = '/library') {
  await renderRouter(
    {
      _layout: () => <Stack screenOptions={{ headerShown: false }} />,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/feed': FeedTab,
      '(tabs)/calm': () => <Text>calm</Text>,
      '(tabs)/pulse': () => <Text>pulse</Text>,
      '(tabs)/talk': () => <Text>talk</Text>,
      library: LibraryScreen,
      'reader/[contentItemId]': () => <Text>reader screen</Text>,
      'viewer/[contentItemId]': () => <Text>viewer screen</Text>,
      'listener/[contentItemId]': () => <Text>listener screen</Text>,
    },
    { initialUrl, wrapper: Providers },
  );
  await settle();
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  saved = [
    item('a', {
      title: 'Sleep and light',
      savedAt: '2026-10-16T12:00:00.000Z',
    }),
    item('b', {
      title: 'Calm breathing',
      format: 'watch',
      playerKind: 'viewer',
      imageUrl: 'https://example.com/b.jpg',
      source: { key: 'yt', name: 'YouTube', iconUrl: null },
      author: { name: 'Mira', handle: null, avatarUrl: null },
    }),
    item('c', {
      title: 'Night sounds',
      format: 'listen',
      playerKind: 'listener',
    }),
    item('d', { title: 'Outside post', playerKind: 'external' }),
  ];
  feedSaved = true;
  failWith = undefined;
  request.mockReset();
  request.mockImplementation(async (url: string, init) => {
    const method = init?.method ?? 'GET';
    if (url === '/library' && method === 'GET') return { items: saved };
    if (url.startsWith('/library/')) {
      if (failWith) throw failWith;
      return undefined;
    }
    if (url === '/feed/today') {
      return {
        status: 'ready',
        localDate: '2026-10-16',
        deliveryTime: '20:30',
        nextDeliversAt: '2026-10-17T17:30:00.000Z',
        items: [feedCard('a', feedSaved)],
      };
    }
    if (url.startsWith('/feed/today/')) return undefined;
    if (url.startsWith('/feed/a/')) {
      return feedCard('a', method === 'PUT');
    }
    if (url === '/usage/today') {
      return { usedSec: 0, limitSec: 0, localDate: '2026-10-16' };
    }
    throw new Error(`unexpected ${method} ${url}`);
  });
});
afterEach(async () => {
  client.clear();
  await settle();
});

describe('Library', () => {
  it('lists rows with title and "source · format · n min"', async () => {
    await open();
    expect(screen.getByRole('header', { name: 'Library' })).toBeTruthy();
    expect(screen.getByLabelText('Search')).toBeTruthy();
    expect(screen.getByText('Sleep and light')).toBeTruthy();
    expect(screen.getAllByText('The Source · Read · 10 min')).toHaveLength(2);
    expect(screen.getByText('YouTube · Watch · 10 min')).toBeTruthy();
    expect(screen.getAllByTestId('tile')).toHaveLength(3);
    expect(screen.getAllByLabelText('Remove from library')).toHaveLength(4);
  });

  it('filters as the user types, by title, source or author, ignoring case', async () => {
    await open();
    const field = screen.getByLabelText('Search');
    await fireEvent.changeText(field, 'SLEEP');
    expect(screen.getByText('Sleep and light')).toBeTruthy();
    expect(screen.queryByText('Calm breathing')).toBeNull();
    await fireEvent.changeText(field, 'youtube');
    expect(screen.getByText('Calm breathing')).toBeTruthy();
    expect(screen.queryByText('Sleep and light')).toBeNull();
    await fireEvent.changeText(field, 'mira');
    expect(screen.getByText('Calm breathing')).toBeTruthy();
    expect(screen.queryByText('Night sounds')).toBeNull();
  });

  it('says so when nothing matches', async () => {
    await open();
    await fireEvent.changeText(screen.getByLabelText('Search'), 'zzz');
    expect(screen.getByText('Nothing found.')).toBeTruthy();
  });

  it('says so when nothing is saved', async () => {
    saved = [];
    await open();
    expect(
      screen.getByText(
        'Nothing saved yet. Tap the bookmark on a post to keep it here.',
      ),
    ).toBeTruthy();
  });

  it('opens each format with fromFeed false, and the browser for external', async () => {
    await open();
    await fireEvent.press(screen.getByLabelText('Sleep and light'));
    await settle();
    expect(screen.getByText('reader screen')).toBeTruthy();
    expect(router.canGoBack()).toBe(true);
    expect(screen).toHavePathnameWithParams('/reader/a?fromFeed=false');
    await act(async () => router.back());
    await fireEvent.press(screen.getByLabelText('Calm breathing'));
    await settle();
    expect(screen.getByText('viewer screen')).toBeTruthy();
    expect(screen).toHavePathnameWithParams('/viewer/b?fromFeed=false');
    await act(async () => router.back());
    await fireEvent.press(screen.getByLabelText('Night sounds'));
    await settle();
    expect(screen.getByText('listener screen')).toBeTruthy();
    expect(screen).toHavePathnameWithParams('/listener/c?fromFeed=false');
    await act(async () => router.back());
    await fireEvent.press(screen.getByLabelText('Outside post'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      'https://example.com/d',
    );
  });

  it('unsaves at once, then Undo saves again', async () => {
    await open();
    await fireEvent.press(screen.getAllByLabelText('Remove from library')[0]!);
    expect(screen.queryByText('Sleep and light')).toBeNull();
    expect(screen.getByText('Removed from your library.')).toBeTruthy();
    await settle();
    expect(calls()).toEqual(['DELETE /library/a']);
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    await settle();
    expect(calls()).toEqual(['DELETE /library/a', 'PUT /library/a']);
    expect(screen.getByText('Sleep and light')).toBeTruthy();
    expect(screen.queryByText('Removed from your library.')).toBeNull();
  });

  it('drops the message after 5 s', async () => {
    await open();
    await fireEvent.press(screen.getAllByLabelText('Remove from library')[0]!);
    await act(() => jest.advanceTimersByTimeAsync(5100));
    expect(screen.queryByText('Removed from your library.')).toBeNull();
  });

  it('brings the row back with a message when unsave fails', async () => {
    failWith = new ApiError(500, 'internal', 'boom');
    await open();
    await fireEvent.press(screen.getAllByLabelText('Remove from library')[0]!);
    await settle();
    expect(screen.getByText('Sleep and light')).toBeTruthy();
    expect(
      screen.getByText("That didn't work. Your change was undone."),
    ).toBeTruthy();
  });

  it('unsaving in the Library updates the cached feed card', async () => {
    await open('/feed');
    await settle();
    expect(
      screen.getByRole('button', { name: 'Saved', selected: true }),
    ).toBeTruthy();
    await act(async () => router.push('/library'));
    await settle();
    await fireEvent.press(screen.getAllByLabelText('Remove from library')[0]!);
    await act(async () => router.back());
    await settle();
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  });

  it('saving on a card marks the cached Library stale', async () => {
    feedSaved = false;
    await open('/feed');
    await act(async () => {
      await client.prefetchQuery({
        queryKey: getLibraryControllerListQueryKey(),
        queryFn: () => ({ items: saved }),
      });
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await settle();
    expect(
      client.getQueryState(getLibraryControllerListQueryKey())?.isInvalidated,
    ).toBe(true);
  });
});
