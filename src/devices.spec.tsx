import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';

import { ApiError, http } from './api/http';
import Devices from './app/devices';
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

const now = Date.now();
const sessions = [
  {
    id: 'a',
    current: true,
    platform: 'ios',
    osVersion: '18.1',
    appVersion: '1.0.0',
    lastUsedAt: new Date(now).toISOString(),
  },
  {
    id: 'b',
    current: false,
    platform: 'android',
    osVersion: '15',
    appVersion: '1.0.1',
    lastUsedAt: new Date(now - 24 * 60 * 60 * 1000).toISOString(),
  },
];
let revokeFails: boolean;

async function open() {
  await renderRouter(
    { index: () => null, devices: Devices },
    { initialUrl: '/devices', wrapper: Providers },
  );
  await settle();
}

const press = async (name: string | RegExp) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await settle();
};

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  revokeFails = false;
  request.mockReset();
  request.mockImplementation(async (url: string, init) => {
    if (init?.method === 'DELETE') {
      if (revokeFails) throw new ApiError(500, 'internal', 'boom');
      return;
    }
    return sessions;
  });
});
afterEach(() => client.clear());

describe('Signed-in devices', () => {
  it('lists each device with its system, app and activity', async () => {
    await open();
    expect(screen.getByText('iPhone')).toBeTruthy();
    expect(screen.getByText('iOS 18.1 · Menty 1.0.0')).toBeTruthy();
    expect(screen.getByText('Active today')).toBeTruthy();
    expect(screen.getByText('Android phone')).toBeTruthy();
    expect(screen.getByText('Android 15 · Menty 1.0.1')).toBeTruthy();
    expect(screen.getByText('Active yesterday')).toBeTruthy();
  });

  it('marks the current device and gives it no button', async () => {
    await open();
    expect(screen.getByText('This device')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Sign out' })).toHaveLength(1);
  });

  it('signs another device out after asking, and removes the row', async () => {
    await open();
    await press('Sign out');
    expect(screen.getByText('Sign out of this device?')).toBeTruthy();
    await fireEvent.press(
      screen.getAllByRole('button', { name: 'Sign out' }).at(-1)!,
    );
    await settle();
    expect(request).toHaveBeenCalledWith(
      '/auth/sessions/b',
      expect.objectContaining({ method: 'DELETE' }),
    );
    expect(screen.queryByText('Android phone')).toBeNull();
    expect(screen.getByText('iPhone')).toBeTruthy();
  });

  it('keeps the row and says so when the request fails', async () => {
    revokeFails = true;
    await open();
    await press('Sign out');
    await fireEvent.press(
      screen.getAllByRole('button', { name: 'Sign out' })[1]!,
    );
    await settle();
    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't sign out that device. Try again.",
    );
    expect(screen.getByText('Android phone')).toBeTruthy();
  });
});
