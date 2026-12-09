import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { http } from './api/http';
import Plan from './app/plan';
import { i18n } from './i18n';

jest.mock('./api/http', () => ({
  ...jest.requireActual('./api/http'),
  http: jest.fn(),
}));

const request = jest.mocked(http);
let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </QueryClientProvider>
);
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));

const plan = {
  hardest: 'evening',
  goal: 'sleep',
  feedMinutes: 15,
  deliveryTime: '20:30',
  topTopics: ['Music', 'Sport'],
  drains: ['news'],
  balanceStart: 75,
};

async function open() {
  await renderRouter(
    {
      plan: Plan,
      feed: () => <Text>feed</Text>,
      'quiz/[key]': () => <Text>quiz</Text>,
    },
    { initialUrl: '/plan', wrapper: Providers },
  );
  await settle();
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  request.mockReset();
  request.mockResolvedValue(plan);
});
afterEach(() => client.clear());

describe('Your plan', () => {
  it('shows the title and the three rows', async () => {
    await open();
    expect(screen.getByText('YOUR PLAN', { exact: false })).toBeTruthy();
    expect(screen.getByText(/Evenings are hardest\./)).toBeTruthy();
    expect(screen.getByText('You want better sleep.')).toBeTruthy();
    expect(screen.getByText('15 min')).toBeTruthy();
    expect(screen.getByText('20:30')).toBeTruthy();
    expect(screen.getByText('Music and Sport first.')).toBeTruthy();
    expect(screen.getByText('Change anytime in Settings.')).toBeTruthy();
  });

  it('Looks right goes to the app', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Looks right' }));
    await settle();
    expect(screen).toHavePathname('/feed');
  });

  it('Adjust goes to Q1', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Adjust' }));
    await settle();
    expect(screen).toHavePathname('/quiz/q1_drains');
  });

  it('offers a retry when the plan does not load', async () => {
    request.mockRejectedValue(new Error('offline'));
    await open();
    expect(
      screen.getByText("Couldn't load your plan. Try again."),
    ).toBeTruthy();
    request.mockResolvedValue(plan);
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await settle();
    expect(screen.getByText('15 min')).toBeTruthy();
  });
});
