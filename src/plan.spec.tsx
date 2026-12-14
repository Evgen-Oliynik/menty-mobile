import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { http } from './api/http';
import CodeStep from './app/auth/code';
import EmailStep from './app/auth/email';
import Plan from './app/plan';
import { i18n } from './i18n';

jest.mock('./api/http', () => ({
  ...jest.requireActual('./api/http'),
  http: jest.fn(),
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
}));
jest.mock('expo-apple-authentication');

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

let isAnonymous: boolean;
let switched: boolean;

/** The API: the plan, `me`, and every sign-in. */
const serve = async (url: string) => {
  if (url === '/me') return { isAnonymous };
  if (url === '/auth/email/start') return undefined;
  if (url.startsWith('/auth/')) {
    isAnonymous = false;
    return { accessToken: 'a', refreshToken: 'r', switched, user: {} };
  }
  return plan;
};

async function open() {
  const view = renderRouter(
    {
      _layout: () => <Stack />,
      index: () => <Text>gate</Text>,
      'auth/email': EmailStep,
      'auth/code': CodeStep,
      plan: Plan,
      feed: () => <Text>feed</Text>,
      'quiz/[key]': () => <Text>quiz</Text>,
    },
    { initialUrl: '/plan', wrapper: Providers },
  );
  await view;
  await settle();
  return view;
}

async function press(name: string) {
  await fireEvent.press(screen.getByRole('button', { name }));
  await settle();
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  request.mockReset();
  request.mockImplementation(serve);
  isAnonymous = false;
  switched = false;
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
    request.mockImplementation(serve);
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await settle();
    expect(screen.getByText('15 min')).toBeTruthy();
  });
});

describe('the account offer after the plan', () => {
  beforeEach(() => {
    isAnonymous = true;
  });

  it('is not made to a signed-in user', async () => {
    isAnonymous = false;
    const view = await open();
    await press('Looks right');
    expect(view.getPathname()).toBe('/feed');
    expect(screen.queryByText('Keep your plan.')).toBeNull();
  });

  it('is made to an anonymous user, with "Not now"', async () => {
    const view = await open();
    await press('Looks right');
    expect(view.getPathname()).toBe('/plan');
    expect(screen.getByText('Keep your plan.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Not now' })).toBeOnTheScreen();
  });

  it.each(['Not now', 'Close', 'Continue with Apple'])(
    'goes on to the feed after "%s"',
    async (name) => {
      const view = await open();
      await press('Looks right');
      await press(name);
      expect(view.getPathname()).toBe('/feed');
      expect(router.canGoBack()).toBe(false);
    },
  );

  it('goes on to the feed after an email code', async () => {
    const view = await open();
    await press('Looks right');
    await press('Continue with email');
    await fireEvent.changeText(
      screen.getByLabelText('Email'),
      'ada@example.com',
    );
    await press('Send code');
    await fireEvent.changeText(screen.getByLabelText('Code'), '123456');
    await settle();
    await settle();
    expect(view.getPathname()).toBe('/feed');
    expect(router.canGoBack()).toBe(false);
  });

  it('starts at `/` after a switch to another account', async () => {
    switched = true;
    const view = await open();
    await press('Looks right');
    await press('Continue with Apple');
    expect(view.getPathname()).toBe('/');
  });
});
