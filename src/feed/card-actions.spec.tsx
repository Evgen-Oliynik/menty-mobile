import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import * as WebBrowser from 'expo-web-browser';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { AppState, type AppStateStatus, LayoutAnimation } from 'react-native';

import type { FeedCard } from '../api/generated/model';
import { ApiError, http } from '../api/http';
import TabsLayout from '../app/(tabs)/_layout';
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

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'dismiss' })),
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

const card = (id: string, rest: Partial<FeedCard> = {}): FeedCard => ({
  author: { name: `Author of ${id}`, handle: null, avatarUrl: null },
  canonicalUrl: `https://example.com/${id}`,
  contentItemId: id,
  format: 'read',
  fullText: true,
  imageUrl: null,
  lengthSec: 720,
  playerKind: 'reader',
  positionSec: 0,
  position: 0,
  publishedAt: '2026-10-09T12:00:00.000Z',
  reason: `Why ${id}`,
  saved: false,
  source: { key: 'src', name: 'The Source', iconUrl: null },
  state: 'seen',
  summary: null,
  title: `Title ${id}`,
  topic: { slug: 'sleep', name: 'Sleep' },
  ...rest,
});

/** The cards as the fake server has them. */
let server: Map<string, FeedCard>;
/** The actions it was asked for, as "METHOD path". */
let calls: string[];
let seenBatches: string[][];
let failing: boolean;

const patches: Record<string, Partial<FeedCard>> = {
  'PUT done': { state: 'done' },
  'DELETE done': { state: 'seen' },
  'PUT saved': { saved: true },
  'DELETE saved': { saved: false },
  'PUT hidden': { state: 'hidden' },
  'DELETE hidden': { state: 'seen' },
};

async function fakeServer(path: string, init: RequestInit = {}) {
  const method = init.method ?? 'GET';
  if (path === '/feed/today') {
    return {
      status: 'ready',
      localDate: '2026-10-16',
      deliveryTime: '20:30',
      nextDeliversAt: '2026-10-17T17:30:00.000Z',
      items: [...server.values()],
    };
  }
  if (path === '/feed/today/seen') {
    seenBatches.push(JSON.parse(init.body as string).contentItemIds);
  } else {
    calls.push(`${method} ${path}`);
  }
  if (failing) throw new ApiError(500, 'internal_error', 'Broken');
  const [, id, action] = path.match(/items\/([^/]+)\/(.+)$/) ?? [];
  const patch = patches[`${method} ${action}`];
  if (!patch) return undefined;
  const next = { ...server.get(id)!, ...patch };
  server.set(id, next);
  return next;
}

const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

async function open(...cards: FeedCard[]) {
  server = new Map(cards.map((item) => [item.contentItemId, item]));
  await renderRouter(
    {
      '(tabs)/_layout': TabsLayout,
      '(tabs)/feed': FeedTab,
      '(tabs)/calm': () => null,
      '(tabs)/pulse': () => null,
      '(tabs)/talk': () => null,
    },
    { initialUrl: '/feed', wrapper: Providers },
  );
  // The request, then the list's own layout pass.
  await wait(100);
  await wait(100);
}

const button = (name: string) => screen.getByRole('button', { name });
const press = async (name: string) => {
  await fireEvent.press(button(name));
  await wait(100);
};
const menuItem = async (name: string) => {
  await press('More');
  await fireEvent.press(
    within(screen.getByTestId('card-menu')).getByRole('menuitem', { name }),
  );
  await wait(100);
};

const path = (action: string) => `/feed/today/items/a/${action}`;

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  calls = [];
  seenBatches = [];
  failing = false;
  request.mockReset();
  request.mockImplementation(fakeServer as typeof http);
  jest.mocked(WebBrowser.openBrowserAsync).mockClear();
  appStateListeners = new Set();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appStateListeners.add(listener);
    return { remove: () => appStateListeners.delete(listener) } as never;
  });
  jest.useFakeTimers({ now: new Date('2026-10-16T18:00:00.000Z') });
});
afterEach(() => client.clear());

describe('Done', () => {
  it('marks the card and keeps it, and a second tap undoes it', async () => {
    await open(card('a'));

    await press('Done');
    expect(button('Done')).toBeSelected();
    expect(screen.getByTestId('card-content')).toHaveStyle({ opacity: 0.5 });
    expect(screen.getByText('Title a')).toBeTruthy();

    await press('Done');
    expect(button('Done')).not.toBeSelected();
    expect(screen.getByTestId('card-content')).not.toHaveStyle({
      opacity: 0.5,
    });
    expect(calls).toEqual([`PUT ${path('done')}`, `DELETE ${path('done')}`]);
  });

  it('changes before the server answers, one request at a time', async () => {
    await open(card('a'));
    const answers: (() => void)[] = [];
    request.mockImplementation(
      ((url: string, init: RequestInit) =>
        new Promise<unknown>((resolve) => {
          answers.push(() => resolve(fakeServer(url, init)));
        })) as typeof http,
    );

    await press('Done');
    await press('Done');
    expect(button('Done')).not.toBeSelected();
    expect(answers).toHaveLength(1);

    // The first answer says done: the second tap still stands.
    await act(async () => answers[0]());
    await wait(100);
    expect(button('Done')).not.toBeSelected();

    await act(async () => answers[1]());
    await wait(100);
    expect(button('Done')).not.toBeSelected();
    expect(calls).toEqual([`PUT ${path('done')}`, `DELETE ${path('done')}`]);
  });
});

describe('Save', () => {
  it('toggles the bookmark', async () => {
    await open(card('a'));

    await press('Save');
    expect(button('Saved')).toBeSelected();

    await press('Saved');
    expect(button('Save')).not.toBeSelected();
    expect(calls).toEqual([`PUT ${path('saved')}`, `DELETE ${path('saved')}`]);
  });
});

describe('Not for me', () => {
  const message = "Hidden. You'll see less like this.";

  it('removes the card with an animation, and Undo brings it back', async () => {
    const animate = jest.spyOn(LayoutAnimation, 'configureNext');
    await open(card('a'), card('b', { format: 'watch' }));

    await fireEvent.press(
      screen.getAllByRole('button', { name: 'Not for me' })[0],
    );
    await wait(100);
    expect(screen.queryByText('Title a')).toBeNull();
    expect(screen.getByText('Title b')).toBeTruthy();
    expect(screen.getByText(message)).toBeTruthy();
    expect(animate).toHaveBeenCalled();

    await press('Undo');
    expect(screen.getByText('Title a')).toBeTruthy();
    expect(screen.queryByText(message)).toBeNull();
    expect(calls).toEqual([
      `PUT ${path('hidden')}`,
      `DELETE ${path('hidden')}`,
    ]);
  });

  it('offers Undo for 5 seconds', async () => {
    await open(card('a'));
    await press('Not for me');

    await wait(4800);
    expect(button('Undo')).toBeTruthy();
    await wait(200);
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(screen.queryByText(message)).toBeNull();
  });

  it('gives a done card back as done', async () => {
    await open(card('a', { state: 'done' }));
    await press('Not for me');
    // The undo is read from the app's guess before the server is heard.
    request.mockImplementation((() => new Promise(() => {})) as typeof http);

    await press('Undo');
    expect(button('Done')).toBeSelected();
  });
});

describe('a failed action', () => {
  const error = "That didn't work. Your change was undone.";

  it.each([
    ['Done', 'Done'],
    ['Save', 'Save'],
  ])('rolls %s back and says so', async (name, after) => {
    await open(card('a'));
    failing = true;

    await press(name);
    expect(button(after)).not.toBeSelected();
    expect(screen.getByText(error)).toBeTruthy();
  });

  it('brings a hidden card back, without Undo', async () => {
    await open(card('a'));
    failing = true;

    await press('Not for me');
    expect(screen.getByText('Title a')).toBeTruthy();
    expect(screen.getByText(error)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('keeps what the server did confirm', async () => {
    await open(card('a'));
    request.mockImplementationOnce(fakeServer as typeof http);
    await press('Save');
    failing = true;

    await press('Done');
    expect(button('Saved')).toBeSelected();
    expect(button('Done')).not.toBeSelected();
  });
});

describe('the "⋯" menu', () => {
  it('lists the four actions and closes by a tap outside', async () => {
    await open(card('a'));
    await press('More');
    const menu = within(screen.getByTestId('card-menu'));
    for (const name of ['Details', 'Open original', 'Save', 'Not for me']) {
      expect(menu.getByRole('menuitem', { name })).toBeTruthy();
    }

    await press('Close menu');
    expect(screen.queryByTestId('card-menu')).toBeNull();
  });

  it('saves, and then says Saved', async () => {
    await open(card('a'));

    await menuItem('Save');
    expect(screen.queryByTestId('card-menu')).toBeNull();
    await menuItem('Saved');
    expect(calls).toEqual([`PUT ${path('saved')}`, `DELETE ${path('saved')}`]);
  });

  it('hides the card', async () => {
    await open(card('a'));

    await menuItem('Not for me');
    expect(screen.queryByText('Title a')).toBeNull();
    expect(calls).toEqual([`PUT ${path('hidden')}`]);
  });

  it('opens the original in the browser and logs it', async () => {
    await open(card('a'));

    await menuItem('Open original');
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      'https://example.com/a',
    );
    expect(calls).toEqual([`POST ${path('open-original')}`]);
  });

  it('shows the Details sheet', async () => {
    await open(card('a'));

    await menuItem('Details');
    for (const text of [
      'Source',
      'Author',
      'Author of a',
      'Published',
      '9 October 2026',
      'Topic',
      'Sleep',
      'Length',
      '12 min',
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    // On the card and in the sheet.
    expect(screen.getAllByText('Why a')).toHaveLength(2);

    await press('Close');
    expect(screen.queryByText('Published')).toBeNull();
  });

  it('leaves unknown details out', async () => {
    await open(
      card('a', {
        author: null,
        publishedAt: null,
        topic: null,
        lengthSec: null,
      }),
    );

    await menuItem('Details');
    expect(screen.getByText('Source')).toBeTruthy();
    for (const text of ['Author', 'Published', 'Topic', 'Length']) {
      expect(screen.queryByText(text)).toBeNull();
    }
  });
});

describe('impressions', () => {
  const unseen = (id: string, rest: Partial<FeedCard> = {}) =>
    card(id, { state: 'unseen', ...rest });
  const background = () =>
    act(async () =>
      appStateListeners.forEach((listener) => listener('background')),
    );

  it('sends the cards seen for a second together, 5 seconds later', async () => {
    await open(unseen('a'), unseen('b'), card('c'));

    // A second in view, then 5 in the queue.
    await wait(5500);
    expect(seenBatches).toEqual([]);
    await wait(1000);
    expect(seenBatches).toEqual([['a', 'b']]);

    await wait(20_000);
    await background();
    expect(seenBatches).toHaveLength(1);
  });

  it('sends the queue when the app goes to the background', async () => {
    await open(unseen('a'));

    await wait(500);
    await background();
    expect(seenBatches).toEqual([]);

    await wait(1000);
    await background();
    expect(seenBatches).toEqual([['a']]);
  });

  it('queues a card that takes the place of a hidden one', async () => {
    // Taller than the screen: one card in view at a time.
    const measure = jest.requireMock<{ measureItemLayout: jest.Mock }>(
      '@shopify/flash-list/dist/recyclerview/utils/measureLayout',
    ).measureItemLayout;
    measure.mockReturnValue({ x: 0, y: 0, width: 400, height: 1600 });
    await open(unseen('a'), unseen('b'));
    await wait(1500);

    await fireEvent.press(
      screen.getAllByRole('button', { name: 'Not for me' })[0],
    );
    await wait(1500);
    await background();
    expect(seenBatches).toEqual([['a', 'b']]);
    measure.mockReturnValue({ x: 0, y: 0, width: 100, height: 100 });
  });

  it('sends again what failed to go', async () => {
    await open(unseen('a'));
    failing = true;
    await wait(7000);
    failing = false;

    await background();
    expect(seenBatches).toEqual([['a'], ['a']]);
  });

  it('queues nothing from another tab, and its cards after a return', async () => {
    await open(card('a'));
    await act(async () => router.navigate('/calm'));
    server = new Map([['b', unseen('b')]]);
    await act(() => client.refetchQueries());

    await wait(7000);
    await background();
    expect(seenBatches).toEqual([]);

    await act(async () => router.navigate('/feed'));
    await wait(1500);
    await background();
    expect(seenBatches).toEqual([['b']]);
  });

  it('does not queue what is already seen', async () => {
    await open(card('a'), card('b', { state: 'done' }));

    await wait(7000);
    await background();
    expect(seenBatches).toEqual([]);
  });
});
