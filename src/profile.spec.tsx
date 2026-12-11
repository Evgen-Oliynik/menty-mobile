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

const request = jest.mocked(http);
let client: QueryClient;
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </QueryClientProvider>
);
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));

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
  request.mockImplementation(async (url: string) =>
    url === '/library'
      ? { items: [{}, {}, {}] }
      : { sources: [source('a', true), source('b', false), source('c', true)] },
  );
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
});
