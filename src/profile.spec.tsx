import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { ApiError, http } from './api/http';
import Profile from './app/profile';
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

let isAnonymous: boolean;
let displayName: string | null;

const source = (key: string, enabled: boolean) => ({
  key,
  name: key,
  iconUrl: null,
  enabled,
});

async function open() {
  await renderRouter(
    {
      index: () => <Text>home</Text>,
      profile: Profile,
      sources: () => <Text>sources screen</Text>,
      settings: () => <Text>settings screen</Text>,
    },
    { initialUrl: '/profile', wrapper: Providers },
  );
  await settle();
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  request.mockReset();
  isAnonymous = false;
  displayName = 'John Poppins';
  request.mockImplementation(async (url: string) => {
    if (url === '/me') {
      return {
        isAnonymous,
        displayName,
        email: isAnonymous ? null : 'mary@example.com',
        createdAt: '2026-10-15T12:00:00.000Z',
      };
    }
    if (url === '/auth/apple') {
      isAnonymous = false;
      return { accessToken: 'a', refreshToken: 'r', switched: false, user: {} };
    }
    return url === '/library'
      ? { items: [{}, {}, {}] }
      : { sources: [source('a', true), source('b', false), source('c', true)] };
  });
});
afterEach(() => client.clear());

describe('Profile', () => {
  it('has the title, Sources with its count and Settings', async () => {
    await open();
    expect(screen.getByRole('header', { name: 'Profile' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sources, 2 on' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Library, 3 saved' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy();
    expect(screen.queryByText('Subscription')).toBeNull();
    expect(screen.queryByText('Notifications')).toBeNull();
    expect(screen.queryByText('Sessions')).toBeNull();
  });

  it('shows no count while the sources are not known', async () => {
    request.mockRejectedValue(new ApiError(500, 'internal', 'boom'));
    await open();
    expect(screen.getByRole('button', { name: 'Sources' })).toBeTruthy();
  });

  it('opens Sources and Settings', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: /Sources/ }));
    await settle();
    expect(screen).toHavePathname('/sources');
  });

  it('opens Settings', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
    await settle();
    expect(screen).toHavePathname('/settings');
  });

  it('shows the name and the month a signed-in user joined', async () => {
    await open();
    expect(screen.getByText('John Poppins')).toBeTruthy();
    expect(screen.getByText('Member since October 2026')).toBeTruthy();
    expect(screen.getByText('J')).toBeTruthy();
    expect(screen.queryByText('mary@example.com')).toBeNull();
  });

  it('shows the email of a user without a name', async () => {
    displayName = null;
    await open();
    expect(screen.getByText('mary@example.com')).toBeTruthy();
    expect(screen.getByText('Member since October 2026')).toBeTruthy();
  });

  it('shows neither line to an anonymous user', async () => {
    isAnonymous = true;
    displayName = null;
    await open();
    expect(screen.queryByText(/Member since/)).toBeNull();
    expect(screen.queryByText('mary@example.com')).toBeNull();
  });

  it('offers no sign-in to a signed-in user', async () => {
    await open();
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
  });

  it('puts "Sign in" above Library for an anonymous user', async () => {
    isAnonymous = true;
    await open();
    const rows = screen
      .getAllByRole('button')
      .map((row) => row.props.accessibilityLabel);
    expect(rows.indexOf('Sign in')).toBe(rows.indexOf('Library, 3 saved') - 1);
  });

  it('signs in from the row, which then goes', async () => {
    isAnonymous = true;
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    await settle();
    expect(screen.getByText('Keep your plan.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Not now' })).toBeNull();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Continue with Apple' }),
    );
    await settle();
    expect(screen).toHavePathname('/profile');
    expect(screen.queryByText('Keep your plan.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
  });
});
