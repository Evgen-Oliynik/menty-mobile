import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import * as WebBrowser from 'expo-web-browser';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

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

// By hand too: without it `requireMock` gives a copy the app does not use.
jest.mock('expo-audio');

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'dismiss' })),
}));

const openBrowser = jest.mocked(WebBrowser.openBrowserAsync);
const { player: native } =
  jest.requireMock<typeof import('../../__mocks__/expo-audio')>('expo-audio');
let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>
      <PlayerProvider>{children}</PlayerProvider>
    </I18nextProvider>
  </QueryClientProvider>
);
const Reader = () => {
  const { contentItemId } = useLocalSearchParams<{ contentItemId: string }>();
  return <Text>{`reader ${contentItemId}`}</Text>;
};

const Viewer = () => {
  const { contentItemId } = useLocalSearchParams<{ contentItemId: string }>();
  return <Text>{`viewer ${contentItemId}`}</Text>;
};

const Listener = () => {
  const { contentItemId } = useLocalSearchParams<{ contentItemId: string }>();
  return <Text>{`listener ${contentItemId}`}</Text>;
};

const card = (
  id: string,
  format: FeedCard['format'],
  rest: Partial<FeedCard> = {},
): FeedCard => ({
  author: { name: `Author of ${id}`, handle: null, avatarUrl: null },
  canonicalUrl: `https://example.com/${id}`,
  contentItemId: id,
  format,
  fullText: true,
  imageUrl: `https://example.com/${id}.jpg`,
  lengthSec: 720,
  playerKind: 'reader',
  positionSec: 0,
  position: 0,
  publishedAt: null,
  reason: `Why ${id}`,
  saved: false,
  source: { key: 'src', name: 'The Source', iconUrl: null },
  state: 'unseen',
  summary: null,
  title: `Title ${id}`,
  topic: null,
  ...rest,
});

const read = card('r', 'read');
const watch = card('w', 'watch');
const listen = card('l', 'listen');

async function open(items: FeedCard[]) {
  jest.mocked(http).mockResolvedValue({
    status: 'ready',
    localDate: '2026-10-16',
    deliveryTime: '20:30',
    nextDeliversAt: '2026-10-17T17:30:00.000Z',
    items,
  });
  await renderRouter(
    {
      '(tabs)/feed': FeedTab,
      'reader/[contentItemId]': Reader,
      'listener/[contentItemId]': Listener,
      'viewer/[contentItemId]': Viewer,
    },
    { initialUrl: '/feed', wrapper: Providers },
  );
  // The request, then the list's own layout pass.
  await act(() => jest.advanceTimersByTimeAsync(1000));
  await act(() => jest.advanceTimersByTimeAsync(1000));
}

const filter = (name: string) =>
  fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  jest.mocked(http).mockReset();
  openBrowser.mockClear();
  jest.clearAllMocks();
  native.replace(null);
  jest.useFakeTimers({ now: new Date('2026-10-16T18:00:00.000Z') });
});
afterEach(() => client.clear());

describe('a ready feed', () => {
  it('has the header, the title and the four filters', async () => {
    await open([read]);
    expect(screen.getByText('Friday 16 October')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Profile' })).toBeTruthy();
    expect(screen.getByRole('header', { name: "Today's feed" })).toBeTruthy();
    for (const name of ['All', 'Read', 'Watch', 'Listen']) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
    expect(screen.queryByRole('button', { name: 'Do' })).toBeNull();
  });

  it('shows a Read card, which opens the Reader', async () => {
    await open([read]);
    expect(screen.getByText('Read · 12 min · Author of r')).toBeTruthy();
    expect(screen.getByText('The Source')).toBeTruthy();
    expect(screen.getByText('Why this')).toBeTruthy();
    expect(screen.getByText('Why r')).toBeTruthy();
    expect(screen.getByTestId('cover')).toBeTruthy();
    for (const name of ['More', 'Done', 'Save', 'Not for me']) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();

    await fireEvent.press(screen.getByText('Title r'));
    await act(() => jest.advanceTimersByTimeAsync(1000));
    expect(screen.getByText('reader r')).toBeTruthy();
    expect(openBrowser).not.toHaveBeenCalled();
  });

  it('keeps the chip and the menu button on a card without an image', async () => {
    await open([card('r', 'read', { imageUrl: null })]);
    expect(screen.queryByTestId('cover')).toBeNull();
    expect(screen.getByText('The Source')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'More' })).toBeTruthy();
  });

  it('shows a Watch card, whose title and Play open the Viewer', async () => {
    await open([watch]);
    expect(screen.getByText('Watch · 12 min · Author of w')).toBeTruthy();
    expect(screen.getByTestId('cover')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Play' }));
    await act(() => jest.advanceTimersByTimeAsync(1000));
    expect(screen.getByText('viewer w')).toBeTruthy();
    expect(openBrowser).not.toHaveBeenCalled();
  });

  it('says the format alone when the length is unknown', async () => {
    await open([card('r', 'read', { lengthSec: null, author: null })]);
    // The filter and the meta line.
    expect(screen.getAllByText('Read')).toHaveLength(2);
    expect(screen.queryByText(/min/)).toBeNull();
  });

  it('keeps the author when the length is unknown', async () => {
    await open([card('r', 'read', { lengthSec: null })]);
    expect(screen.getByText('Read · Author of r')).toBeTruthy();
  });

  it('filters the loaded items by format', async () => {
    await open([read, watch, listen]);
    await filter('Watch');
    expect(screen.getByText('Title w')).toBeTruthy();
    expect(screen.queryByText('Title r')).toBeNull();
    expect(screen.queryByText('Title l')).toBeNull();

    await filter('All');
    expect(screen.getByText('Title r')).toBeTruthy();
    expect(screen.getByText('Title l')).toBeTruthy();
    expect(http).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['Read', 'Nothing to read today.', watch],
    ['Watch', 'Nothing to watch today.', read],
    ['Listen', 'Nothing to listen today.', read],
  ])('says so when %s has no items', async (name, text, other) => {
    await open([other]);
    await filter(name);
    expect(screen.getByText(text)).toBeTruthy();
  });

  it('leaves hidden items out, of the filters too', async () => {
    await open([read, card('h', 'watch', { state: 'hidden' })]);
    expect(screen.getByText('Title r')).toBeTruthy();
    expect(screen.queryByText('Title h')).toBeNull();

    await filter('Watch');
    expect(screen.getByText('Nothing to watch today.')).toBeTruthy();
  });
});

describe('a Listen card', () => {
  const settle = () => act(() => jest.advanceTimersByTimeAsync(1000));
  const press = async (name: string, role: 'button' | 'link' = 'button') => {
    await fireEvent.press(screen.getByRole(role, { name }));
    await settle();
  };
  const report = async (state: Partial<typeof native>) => {
    await act(async () => {
      Object.assign(native, state);
      native.emit();
    });
    await settle();
  };

  /** The feed, and `l` behind it with `playback` to give. */
  async function openListen(
    items: FeedCard[],
    playback: object | null = {
      type: 'audio',
      audioUrl: 'https://example.com/l.mp3',
      mime: 'audio/mpeg',
    },
  ) {
    await open(items);
    jest.mocked(http).mockImplementation(async (url) =>
      url === '/content/l'
        ? {
            contentItemId: 'l',
            title: 'Title l',
            source: listen.source,
            imageUrl: listen.imageUrl,
            lengthSec: 720,
            positionSec: items[0].positionSec,
            playback,
          }
        : undefined,
    );
  }

  const seenIds = () =>
    jest
      .mocked(http)
      .mock.calls.filter(([url]) => url === '/feed/today/seen')
      .flatMap(([, init]) => JSON.parse(init!.body as string).contentItemIds);

  it('shows the length alone before the first play', async () => {
    await open([listen]);
    expect(screen.getByText('Listen · 12 min · Author of l')).toBeTruthy();
    expect(screen.getByTestId('artwork')).toBeTruthy();
    expect(screen.getByText('12:00')).toBeTruthy();
  });

  it('shows where a card that is not playing stopped', async () => {
    await open([card('l', 'listen', { positionSec: 220 })]);
    expect(screen.getByText('3:40 / 12:00')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  });

  it('plays and pauses in place', async () => {
    await openListen([card('l', 'listen', { positionSec: 220 })]);

    await press('Play');
    await report({ isLoaded: true, duration: 720 });
    expect(native.play).toHaveBeenCalled();
    await report({ currentTime: 225 });
    expect(screen.getByText('3:45 / 12:00')).toBeTruthy();
    expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({
      now: 225,
      max: 720,
    });

    await press('Pause');
    expect(native.playing).toBe(false);
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
    expect(screen.getByText('3:45 / 12:00')).toBeTruthy();
    expect(openBrowser).not.toHaveBeenCalled();
  });

  it('opens the Listener from the card itself, and plays', async () => {
    await openListen([listen]);
    await press('Title l', 'link');
    await report({ isLoaded: true, duration: 720 });

    expect(screen.getByText('listener l')).toBeTruthy();
    expect(native.play).toHaveBeenCalled();
    expect(openBrowser).not.toHaveBeenCalled();
  });

  it('is seen once it plays', async () => {
    await openListen([listen]);
    await press('Play');
    await report({ isLoaded: true, duration: 720 });
    await act(() => jest.advanceTimersByTimeAsync(5000));
    expect(seenIds()).toContain('l');
  });

  it('offers the original of an item that cannot play', async () => {
    await openListen([listen], null);
    await press('Play');
    expect(screen.getByText("Couldn't play this.")).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();

    await press('Open original');
    expect(openBrowser).toHaveBeenCalledWith(listen.canonicalUrl);
  });
});
