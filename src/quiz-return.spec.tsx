import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { http } from './api/http';
import QuizStep from './app/quiz/[key]';
import Settings from './app/settings';
import { i18n } from './i18n';

jest.mock('./api/http', () => ({
  ...jest.requireActual('./api/http'),
  http: jest.fn(),
}));

const request = jest.mocked(http);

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
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </QueryClientProvider>
);
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));

const button = (name: string | RegExp) => screen.getByRole('button', { name });
async function press(name: string | RegExp) {
  await fireEvent.press(button(name));
  await settle();
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  request.mockReset();
  request.mockImplementation(async (url, options) => {
    if (url === '/topics') return catalog;
    if (url === '/settings') {
      return {
        answersSummary: { hardest: 'evening', format: 'read' },
        deliveryTime: '20:30',
        feedMinutes: 15,
      };
    }
    if (options?.method === 'PUT') return undefined;
    if (options?.method === 'POST') return {};
    return { answers, completed: true, nextKey: null };
  });
});
afterEach(() => client.clear());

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
