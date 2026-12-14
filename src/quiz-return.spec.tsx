import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { http } from './api/http';
import FeedTab from './app/(tabs)/feed';
import QuizStep from './app/quiz/[key]';
import Settings from './app/settings';
import { i18n } from './i18n';
import { PlayerProvider } from './player/player';
import { FEED_REFETCH_MS, resetSourcesChange } from './sources/sources-change';

jest.mock('./api/http', () => ({
  ...jest.requireActual('./api/http'),
  http: jest.fn(),
}));

jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: 'Europe/Kyiv' }],
  getLocales: () => [{ languageTag: 'en-GB', languageCode: 'en' }],
}));

const request = jest.mocked(http);
let feedWillUpdate: boolean;
const feedCalls = () =>
  request.mock.calls.filter(([url]) => url === '/feed/today');

// Every answer is saved, as when the quiz is reopened from Settings.
const answers = {
  q1_drains: { categories: ['news'] },
  q2_phone_hours: { hours: 3 },
  q3_topics: { topicIds: ['music'] },
  q4_goal: { goal: 'focus' },
  q5_hardest: { time: 'evening' },
  q6_minutes: { minutes: 15 },
  q6_format: { format: 'read' },
};
const catalog = [
  { id: 'music', name: 'Music', slug: 'music', iconUrl: null, subtopics: [] },
];

let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>
      <PlayerProvider>{children}</PlayerProvider>
    </I18nextProvider>
  </QueryClientProvider>
);
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));

const button = (name: string | RegExp) => screen.getByRole('button', { name });
async function press(name: string | RegExp) {
  await fireEvent.press(button(name));
  await settle();
}

beforeEach(() => {
  resetSourcesChange();
  feedWillUpdate = false;
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  request.mockReset();
  request.mockImplementation(async (url, options) => {
    if (url === '/topics') return catalog;
    if (url === '/settings') {
      return {
        answersSummary: { goal: 'focus', hardest: 'evening', format: 'read' },
        deliveryTime: '20:30',
        feedMinutes: 15,
      };
    }
    if (options?.method === 'PUT') return undefined;
    if (url === '/feed/today') {
      return {
        status: 'waiting',
        deliversAt: '2099-10-16T17:30:00.000Z',
        deliveryTime: '20:30',
        localDate: '2026-10-16',
      };
    }
    if (options?.method === 'POST') return { feedWillUpdate };
    return { answers, completed: true, nextKey: null };
  });
});
afterEach(async () => {
  client.clear();
  resetSourcesChange();
  await settle();
});

const routes = {
  intro: () => <Text>intro</Text>,
  plan: () => <Text>plan</Text>,
  settings: Settings,
  'quiz/[key]': QuizStep,
};

async function throughToQ6() {
  await press('Next'); // Q1
  await press('Next'); // Q2
  await press('Next'); // Q3
  await press('Next'); // Q4
  await press('Next'); // Q5
  expect(screen).toHavePathname('/quiz/q6');
}

describe('finishing Q6', () => {
  it('lands on Your plan when the quiz came from the intro', async () => {
    await renderRouter(routes, {
      initialUrl: '/intro',
      wrapper: Providers,
    });
    await settle();
    await act(() => router.push('/quiz/q1_drains'));
    await settle();
    await throughToQ6();

    await press('See my plan');

    expect(screen).toHavePathname('/plan');
  });

  it('lands back in Settings when the quiz came from Your answers', async () => {
    await renderRouter(routes, {
      initialUrl: '/settings',
      wrapper: Providers,
    });
    await settle();
    await press(/Your answers/);
    expect(screen).toHavePathname('/quiz/q1_drains');
    await throughToQ6();

    await press('See my plan');

    expect(screen).toHavePathname('/settings');
  });
});

const notice = () =>
  screen.queryByText('Your feed will update in a couple of minutes.');

async function go(to: () => void) {
  await act(async () => to());
  await settle();
}

// The two ways back into a finished quiz, each ending on the Feed.
const reruns = {
  Settings: async () => {
    await go(() => router.push('/settings'));
    await press(/Your answers/);
    await throughToQ6();
    await press('See my plan');
    expect(screen).toHavePathname('/settings');
    await go(() => router.back());
  },
  "the plan's adjust link": async () => {
    await go(() => router.push('/plan'));
    await go(() => router.push('/quiz/q1_drains'));
    await throughToQ6();
    await press('See my plan');
    expect(screen).toHavePathname('/plan');
    await go(() => router.back());
  },
};

describe.each(Object.entries(reruns))('a quiz rerun from %s', (_, rerun) => {
  async function open() {
    await renderRouter(
      {
        ...routes,
        _layout: () => <Stack screenOptions={{ headerShown: false }} />,
        feed: FeedTab,
      },
      { initialUrl: '/feed', wrapper: Providers },
    );
    await settle();
    expect(feedCalls()).toHaveLength(1);
    await rerun();
    expect(screen).toHavePathname('/feed');
  }

  it('says the feed will update, and refetches it 2 minutes later', async () => {
    feedWillUpdate = true;
    await open();
    expect(notice()).toBeTruthy();
    expect(feedCalls()).toHaveLength(1);
    await act(() => jest.advanceTimersByTimeAsync(FEED_REFETCH_MS));
    expect(feedCalls()).toHaveLength(2);
  });

  it('says and refetches nothing when nothing rebuilds', async () => {
    await open();
    expect(notice()).toBeNull();
    await act(() => jest.advanceTimersByTimeAsync(FEED_REFETCH_MS * 2));
    expect(feedCalls()).toHaveLength(1);
  });
});
