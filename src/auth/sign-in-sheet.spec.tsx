import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ComponentProps, ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Platform, Text } from 'react-native';

import { getMeControllerGetQueryKey } from '../api/generated/endpoints';
import { ApiError, http, onSessionReplaced } from '../api/http';
import { loadTokens } from '../api/token-store';
import { i18n } from '../i18n';
import { SignInSheet } from './sign-in-sheet';

jest.mock('../api/http', () => ({
  ...jest.requireActual('../api/http'),
  http: jest.fn(),
}));
jest.mock('expo-secure-store', () => {
  const items = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => items.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      items.set(key, value);
    }),
  };
});
jest.mock('expo-apple-authentication');
jest.mock('@react-native-google-signin/google-signin');

const request = jest.mocked(http);
const apple = jest.requireMock('expo-apple-authentication');
const { GoogleSignin } = jest.requireMock(
  '@react-native-google-signin/google-signin',
);

const APPLE = 'Continue with Apple';
const GOOGLE = 'Continue with Google';
const EMAIL = 'Continue with email';
const ERROR = "Couldn't sign you in. Try again.";

const answer = (switched: boolean) => ({
  accessToken: 'new-access',
  refreshToken: 'new-refresh',
  switched,
  user: {},
});

const onDone = jest.fn();
const replaced = jest.fn();
const onDismiss = jest.fn();
let client: QueryClient;
let stopListening: () => void;

const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </QueryClientProvider>
);
const settle = () => act(() => jest.advanceTimersByTimeAsync(100));
const button = (name: string) => screen.getByRole('button', { name });
const query = (name: string) => screen.queryByRole('button', { name });
async function press(name: string) {
  await fireEvent.press(button(name));
  await settle();
}

async function open(
  props: Partial<ComponentProps<typeof SignInSheet>> = {},
): Promise<ReturnType<typeof renderRouter>> {
  const view = renderRouter(
    {
      _layout: () => <Stack />,
      index: () => <Text>gate</Text>,
      profile: () => (
        <SignInSheet onDone={onDone} onDismiss={onDismiss} {...props} />
      ),
    },
    { initialUrl: '/profile', wrapper: Providers },
  );
  await view;
  await settle();
  return view;
}

beforeEach(() => {
  jest.clearAllMocks();
  stopListening = onSessionReplaced(replaced);
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web-client-id';
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = 'ios-client-id';
  client = new QueryClient();
  client.setQueryData(getMeControllerGetQueryKey(), { id: 'me' });
  client.setQueryData(['feed'], { id: 'feed' });
});

afterEach(() => {
  delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  stopListening();
  client.clear();
  jest.restoreAllMocks();
});

describe('what it offers', () => {
  it('has every way in on iOS', async () => {
    await open();
    expect(screen.getByText('Keep your plan.')).toBeOnTheScreen();
    expect(screen.getByTestId('logo')).toBeOnTheScreen();
    expect(button(APPLE)).toBeOnTheScreen();
    expect(button(GOOGLE)).toBeOnTheScreen();
    expect(button(EMAIL)).toBeOnTheScreen();
    expect(screen.queryByText(/Terms|Privacy Policy/)).toBeNull();
  });

  it('has no Apple on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await open();
    expect(query(APPLE)).toBeNull();
    expect(button(GOOGLE)).toBeOnTheScreen();
  });

  it.each(['ios', 'android'] as const)(
    'has no Google on %s when it is not configured',
    async (os) => {
      jest.replaceProperty(Platform, 'OS', os);
      delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
      await open();
      expect(query(GOOGLE)).toBeNull();
      expect(query(APPLE) !== null).toBe(os === 'ios');
      expect(button(EMAIL)).toBeOnTheScreen();
    },
  );

  it('has no "Not now" by default, and dismisses from above the card', async () => {
    await open();
    expect(query('Not now')).toBeNull();
    await press('Close');
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('dismisses with "Not now" when allowed', async () => {
    await open({ allowNotNow: true });
    await press('Not now');
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe('signing in', () => {
  it.each([
    [APPLE, GOOGLE, '/auth/apple'],
    [GOOGLE, APPLE, '/auth/google'],
  ])('%s: a spinner, and the rest disabled', async (pressed, other, path) => {
    request.mockReturnValue(new Promise(() => {}));
    await open({ allowNotNow: true });
    await press(pressed);

    expect(request).toHaveBeenCalledWith(path, expect.anything());
    expect(button(pressed)).toBeBusy();
    for (const name of [other, EMAIL, 'Not now']) {
      expect(button(name)).toBeDisabled();
    }
    await press('Close');
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('goes back to how it was after a cancel', async () => {
    apple.signInAsync.mockRejectedValueOnce(
      Object.assign(new Error('canceled'), { code: 'ERR_REQUEST_CANCELED' }),
    );
    GoogleSignin.signIn.mockResolvedValueOnce({
      type: 'cancelled',
      data: null,
    });
    await open();

    for (const name of [APPLE, GOOGLE]) {
      await press(name);
      expect(button(name)).toBeEnabled();
    }
    expect(request).not.toHaveBeenCalled();
    expect(screen.queryByText(ERROR)).toBeNull();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('says so when it fails, until the next try', async () => {
    request.mockRejectedValueOnce(
      new ApiError(401, 'invalid_identity_token', 'Invalid identity token'),
    );
    await open();

    await press(GOOGLE);
    expect(screen.getByText(ERROR)).toBeOnTheScreen();
    expect(button(GOOGLE)).toBeEnabled();
    expect(onDone).not.toHaveBeenCalled();

    GoogleSignin.signIn.mockResolvedValueOnce({
      type: 'cancelled',
      data: null,
    });
    await press(GOOGLE);
    expect(screen.queryByText(ERROR)).toBeNull();
  });
});

describe('completeSignIn', () => {
  it('for the same user: saves the tokens, refetches `me` and is done', async () => {
    request.mockResolvedValueOnce(answer(false));
    const view = await open();
    await press(APPLE);

    await expect(loadTokens()).resolves.toEqual({
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
    });
    expect(
      client.getQueryState(getMeControllerGetQueryKey())?.isInvalidated,
    ).toBe(true);
    expect(client.getQueryState(['feed'])?.isInvalidated).toBe(false);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(view.getPathname()).toBe('/profile');
  });

  it('for another account: tells the app the session was replaced and starts at `/`', async () => {
    request.mockResolvedValueOnce(answer(true));
    const view = await open();
    await press(GOOGLE);

    await expect(loadTokens()).resolves.toMatchObject({
      accessToken: 'new-access',
    });
    expect(replaced).toHaveBeenCalledTimes(1);
    expect(view.getPathname()).toBe('/');
    expect(onDone).not.toHaveBeenCalled();
  });
});
