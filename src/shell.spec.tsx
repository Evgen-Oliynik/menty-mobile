import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { ApiError, http } from './api/http';
import Gate from './app';
import CalmTab from './app/(tabs)/calm';
import FeedTab from './app/(tabs)/feed';
import TabsLayout from './app/(tabs)/_layout';
import PulseTab from './app/(tabs)/pulse';
import TalkTab from './app/(tabs)/talk';
import Profile from './app/profile';
import Settings from './app/settings';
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

const request = jest.mocked(http);
let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>
      <PlayerProvider>{children}</PlayerProvider>
    </I18nextProvider>
  </QueryClientProvider>
);
const settle = () => act(() => jest.advanceTimersByTimeAsync(1000));

const feed = {
  deliversAt: '2026-10-16T17:30:00.000Z',
  deliveryTime: '20:30',
  localDate: '2026-10-16',
  status: 'waiting',
};

/** The API: `onboarding` is what `GET /onboarding` says, `feedError` fails the feed. */
function serverSays(
  onboarding: { completed: boolean; nextKey: string | null },
  feedError?: ApiError,
) {
  request.mockImplementation(async (url: string) => {
    if (url === '/onboarding') return { answers: {}, ...onboarding };
    if (url === '/feed/today') {
      if (feedError) throw feedError;
      return feed;
    }
    if (url === '/sources') return { sources: [] };
    if (url === '/me') return { isAnonymous: true };
    throw new Error(`unexpected ${url}`);
  });
}

const Intro = () => <Text>intro</Text>;
const Quiz = () => {
  const { key } = useLocalSearchParams<{ key: string }>();
  return <Text>{`quiz ${key}`}</Text>;
};

async function open(url = '/') {
  await renderRouter(
    {
      index: Gate,
      intro: Intro,
      'quiz/[key]': Quiz,
      profile: Profile,
      settings: Settings,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/feed': FeedTab,
      '(tabs)/calm': CalmTab,
      '(tabs)/pulse': PulseTab,
      '(tabs)/talk': TalkTab,
    },
    { initialUrl: url, wrapper: Providers },
  );
  // The request, the redirect, and the request of the screen it lands on.
  await settle();
  await settle();
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  request.mockReset();
  jest.useFakeTimers({ now: new Date('2026-10-16T15:15:00.000Z') });
});
afterEach(() => client.clear());

describe('routing gate', () => {
  it('sends a user with no answers to the intro', async () => {
    serverSays({ completed: false, nextKey: 'q1_drains' });
    await open();
    expect(screen.getByText('intro')).toBeTruthy();
  });

  it('opens the quiz at the next step', async () => {
    serverSays({ completed: false, nextKey: 'q3_topics' });
    await open();
    expect(screen.getByText('quiz q3_topics')).toBeTruthy();
  });

  it('opens the last step when every step is answered', async () => {
    serverSays({ completed: false, nextKey: null });
    await open();
    expect(screen.getByText('quiz q6')).toBeTruthy();
  });

  it('sends a completed user to the tabs, with no way back to the quiz', async () => {
    serverSays({ completed: true, nextKey: null });
    await open();
    expect(screen.getByText('Your feed arrives at 20:30.')).toBeTruthy();
    expect(router.canGoBack()).toBe(false);
  });

  it('offers a retry when the server cannot be reached', async () => {
    request.mockRejectedValue(new TypeError('offline'));
    await open();
    expect(screen.getByRole('alert')).toBeTruthy();

    serverSays({ completed: true, nextKey: null });
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await settle();
    await settle();
    expect(screen.getByText('Your feed arrives at 20:30.')).toBeTruthy();
  });

  it('system Back on a resumed quiz goes to the previous step', async () => {
    serverSays({ completed: false, nextKey: 'q3_topics' });
    await open();
    expect(router.canGoBack()).toBe(true);

    await act(async () => router.back());
    expect(screen.getByText('quiz q2_phone_hours')).toBeTruthy();
    await act(async () => router.back());
    expect(screen.getByText('quiz q1_drains')).toBeTruthy();
    expect(router.canGoBack()).toBe(false);
  });
});

describe('tabs', () => {
  beforeEach(() => serverSays({ completed: true, nextKey: null }));

  it.each([['Calm'], ['Pulse'], ['Talk']])('%s is locked', async (name) => {
    await open();
    await fireEvent.press(screen.getByRole('tab', { name }));
    await settle();
    expect(
      screen.getByText(`Create an account to unlock ${name}.`),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Create an account' }),
    ).toBeEnabled();
  });

  it('has Feed, Calm, Pulse and Talk in the bar', async () => {
    await open();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
  });

  it('the avatar opens Profile', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Profile' }));
    await settle();
    expect(screen.getByRole('header', { name: 'Profile' })).toBeTruthy();
  });
});

describe('Feed tab', () => {
  it('shows the date, the countdown and the arrival time', async () => {
    serverSays({ completed: true, nextKey: null });
    await open();
    expect(screen.getByText('Friday 16 October')).toBeTruthy();
    expect(screen.getByText('In 2 h 15 min')).toBeTruthy();
    expect(screen.getByText('Your feed arrives at 20:30.')).toBeTruthy();
    expect(
      screen.getByText(
        "Until then, there's nothing to scroll here. That's the point.",
      ),
    ).toBeTruthy();
  });

  it('counts down each minute', async () => {
    serverSays({ completed: true, nextKey: null });
    await open();
    expect(screen.getByText('In 2 h 15 min')).toBeTruthy();

    await act(() => jest.advanceTimersByTimeAsync(61 * 60_000));
    expect(screen.getByText('In 1 h 14 min')).toBeTruthy();
  });

  it('goes back to the quiz when the server forgot the onboarding', async () => {
    serverSays(
      { completed: false, nextKey: 'q1_drains' },
      new ApiError(403, 'onboarding_required', 'Finish onboarding'),
    );
    await open('/feed');
    expect(screen.getByText('intro')).toBeTruthy();
  });
});
