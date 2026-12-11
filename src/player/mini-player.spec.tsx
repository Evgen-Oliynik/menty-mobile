import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Pressable, Text } from 'react-native';

import TabsLayout from '../app/(tabs)/_layout';
import type { ContentResponse } from '../api/generated/model';
import { http } from '../api/http';
import { i18n } from '../i18n';
import { PlayerProvider, usePlayer } from './player';

// By hand too: without it `requireMock` gives a copy the app does not use.
jest.mock('expo-audio');

jest.mock('../api/http', () => ({
  ...jest.requireActual('../api/http'),
  http: jest.fn(),
}));

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageTag: 'en-GB', languageCode: 'en' }],
}));

const { player: native } =
  jest.requireMock<typeof import('../../__mocks__/expo-audio')>('expo-audio');

const content: ContentResponse = {
  author: null,
  blocks: [],
  canonicalUrl: 'https://example.com/a',
  contentItemId: 'a',
  format: 'listen',
  fullText: false,
  imageUrl: null,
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
  title: 'An episode',
};

let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>
      <PlayerProvider>{children}</PlayerProvider>
    </I18nextProvider>
  </QueryClientProvider>
);
/** Stands for a card: loads the item. */
const Tab = () => {
  const { play } = usePlayer();
  return (
    <Pressable onPress={() => play('a', true)}>
      <Text>load</Text>
    </Pressable>
  );
};
const Listener = () => {
  const { contentItemId } = useLocalSearchParams<{ contentItemId: string }>();
  return <Text>{`listener ${contentItemId}`}</Text>;
};

const wait = () => act(() => jest.advanceTimersByTimeAsync(1000));
const press = async (name: string | RegExp) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await wait();
};
const miniPlayer = () => screen.queryByTestId('mini-player');

async function load() {
  await renderRouter(
    {
      '(tabs)/_layout': TabsLayout,
      '(tabs)/feed': Tab,
      '(tabs)/calm': Tab,
      '(tabs)/pulse': Tab,
      '(tabs)/talk': Tab,
      'listener/[contentItemId]': Listener,
    },
    { initialUrl: '/feed', wrapper: Providers },
  );
  await wait();
  expect(miniPlayer()).toBeNull();
  await fireEvent.press(screen.getByText('load'));
  await wait();
  await act(async () => {
    Object.assign(native, { isLoaded: true, duration: 720 });
    native.emit();
  });
  await wait();
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-16T18:00:00.000Z') });
  jest.clearAllMocks();
  native.replace(null);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  jest
    .mocked(http)
    .mockImplementation(async (url) =>
      url === '/content/a' ? content : undefined,
    );
});
afterEach(() => client.clear());

it('shows the loaded item on every tab', async () => {
  await load();

  for (const tab of ['Feed', 'Calm', 'Pulse', 'Talk']) {
    await fireEvent.press(screen.getByRole('tab', { name: tab }));
    await wait();
    expect(miniPlayer()).toBeOnTheScreen();
    expect(screen.getByText('The Source')).toBeOnTheScreen();
    expect(screen.getByText('An episode')).toBeOnTheScreen();
  }
  expect(screen.getByTestId('tab-bar')).toHaveStyle({
    borderBottomLeftRadius: 20,
  });
});

it('pauses and resumes', async () => {
  await load();

  await press('Pause');
  expect(native.playing).toBe(false);
  await press('Play');
  expect(native.playing).toBe(true);
});

it('opens the Listener', async () => {
  await load();
  await press('Pause');

  await press('Open the player, The Source, An episode');

  expect(screen.getByText('listener a')).toBeOnTheScreen();
  // Looking is not playing.
  expect(native.playing).toBe(false);
});

it('stops and goes away on close', async () => {
  await load();

  await press('Stop playing');

  expect(native.playing).toBe(false);
  expect(native.clearLockScreenControls).toHaveBeenCalled();
  expect(miniPlayer()).toBeNull();
  expect(screen.getByTestId('tab-bar')).not.toHaveStyle({
    borderBottomLeftRadius: 20,
  });
});
