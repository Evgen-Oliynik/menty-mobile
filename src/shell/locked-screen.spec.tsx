import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';

import { http } from '../api/http';
import { i18n } from '../i18n';
import { LockedScreen } from './locked-screen';

jest.mock('../api/http', () => ({
  ...jest.requireActual('../api/http'),
  http: jest.fn(),
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
}));
jest.mock('expo-apple-authentication');

const request = jest.mocked(http);
let client: QueryClient;
let isAnonymous: boolean;

const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </QueryClientProvider>
);
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));
const query = (name: string) => screen.queryByRole('button', { name });
async function press(name: string) {
  await fireEvent.press(screen.getByRole('button', { name }));
  await settle();
}

async function open() {
  await renderRouter(
    { calm: () => <LockedScreen name="Calm" /> },
    { initialUrl: '/calm', wrapper: Providers },
  );
  await settle();
}

beforeEach(() => {
  client = new QueryClient();
  isAnonymous = true;
  request.mockReset();
  request.mockImplementation(async (url: string) => {
    if (url === '/me') return { isAnonymous };
    isAnonymous = false;
    return { accessToken: 'a', refreshToken: 'r', switched: false, user: {} };
  });
});
afterEach(() => client.clear());

describe('a locked tab', () => {
  it('says a signed-in user has it coming, with no button', async () => {
    isAnonymous = false;
    await open();
    expect(screen.getByText('Calm is coming soon.')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows only the lock while /me is pending', async () => {
    request.mockImplementation(() => new Promise(() => {}));
    await open();
    expect(screen.queryByRole('header')).toBeNull();
    expect(screen.queryByText(/Calm/)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows only the lock when /me failed with nothing cached', async () => {
    request.mockRejectedValue(new Error('offline'));
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await open();
    expect(screen.queryByRole('header')).toBeNull();
    expect(screen.queryByText(/Calm/)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('offers an anonymous user an account', async () => {
    await open();
    expect(
      screen.getByText('Create an account to unlock Calm.'),
    ).toBeOnTheScreen();

    await press('Create an account');
    expect(screen.getByText('Keep your plan.')).toBeOnTheScreen();
    expect(query('Not now')).toBeNull();

    await press('Close');
    expect(screen.queryByText('Keep your plan.')).toBeNull();
    expect(query('Create an account')).toBeOnTheScreen();
  });

  it('changes once they have signed in', async () => {
    await open();
    await press('Create an account');
    await press('Continue with Apple');

    expect(screen.queryByText('Keep your plan.')).toBeNull();
    expect(screen.getByText('Calm is coming soon.')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
