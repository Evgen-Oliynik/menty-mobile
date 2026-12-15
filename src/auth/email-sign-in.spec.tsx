import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Stack, router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { getMeControllerGetQueryKey } from '../api/generated/endpoints';
import { ApiError, http, onSessionReplaced } from '../api/http';
import { loadTokens } from '../api/token-store';
import TabsLayout from '../app/(tabs)/_layout';
import CodeStep from '../app/auth/code';
import EmailStep from '../app/auth/email';
import { i18n } from '../i18n';
import { PlayerProvider } from '../player/player';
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

const request = jest.mocked(http);
const onDone = jest.fn();
const replaced = jest.fn();
const onDismiss = jest.fn();
let client: QueryClient;
let stopListening: () => void;

const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <PlayerProvider>
      <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
    </PlayerProvider>
  </QueryClientProvider>
);
const Opener = () => <SignInSheet onDone={onDone} onDismiss={onDismiss} />;

const advance = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const button = (name: string) => screen.getByRole('button', { name });
async function press(name: string) {
  await fireEvent.press(button(name));
  await advance(100);
}
async function type(label: string, text: string) {
  await fireEvent.changeText(screen.getByLabelText(label), text);
  await advance(100);
}

const apiError = (
  status: number,
  code: string,
  details?: Record<string, unknown>,
) => new ApiError(status, code, code, details);
const answer = (switched: boolean) => ({
  accessToken: 'new-access',
  refreshToken: 'new-refresh',
  switched,
  user: {},
});

async function open(initialUrl = '/profile') {
  const view = renderRouter(
    {
      _layout: () => <Stack />,
      index: () => <Text>gate</Text>,
      profile: Opener,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/feed': () => <Text>feed</Text>,
      '(tabs)/calm': Opener,
      '(tabs)/pulse': () => <Text>pulse</Text>,
      '(tabs)/talk': () => <Text>talk</Text>,
      'auth/email': EmailStep,
      'auth/code': CodeStep,
    },
    { initialUrl, wrapper: Providers },
  );
  await view;
  await advance(100);
  return view;
}

/** From the sheet to the code step, with a code just sent. */
async function toCodeStep(initialUrl?: string) {
  const view = await open(initialUrl);
  await press('Continue with email');
  await type('Email', 'ada@example.com');
  request.mockResolvedValueOnce(undefined);
  await press('Send code');
  return view;
}

beforeEach(() => {
  jest.clearAllMocks();
  stopListening = onSessionReplaced(replaced);
  request.mockReset();
  client = new QueryClient();
  client.setQueryData(getMeControllerGetQueryKey(), { id: 'me' });
});

afterEach(() => {
  stopListening();
  client.clear();
});

describe('the email step', () => {
  it('opens from the sheet, which gets out of the way', async () => {
    const view = await open();
    await press('Continue with email');

    expect(view.getPathname()).toBe('/auth/email');
    expect(screen.queryByText('Keep your plan.')).toBeNull();
    expect(screen.getByText("What's your email?")).toBeOnTheScreen();
    expect(screen.getByLabelText('Email').props).toMatchObject({
      keyboardType: 'email-address',
      autoCorrect: false,
      textContentType: 'emailAddress',
      autoComplete: 'email',
    });
    expect(onDismiss).not.toHaveBeenCalled();

    await press('Back');
    expect(view.getPathname()).toBe('/profile');
    expect(screen.getByText('Keep your plan.')).toBeOnTheScreen();
  });

  it('sends only what looks like an email', async () => {
    await open();
    await press('Continue with email');

    for (const text of ['', 'ada', 'ada@example', 'a da@example.com']) {
      await type('Email', text);
      expect(button('Send code')).toBeDisabled();
    }
    await type('Email', ' ada@example.com ');
    expect(button('Send code')).toBeEnabled();
  });

  it('sends the code and opens the code step', async () => {
    const view = await toCodeStep();

    expect(request).toHaveBeenCalledWith(
      '/auth/email/start',
      expect.objectContaining({
        body: JSON.stringify({ email: 'ada@example.com' }),
      }),
    );
    expect(view.getPathname()).toBe('/auth/code');
    expect(screen.getByText('Check your email')).toBeOnTheScreen();
    expect(
      screen.getByText('We sent a 6-digit code to ada@example.com.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Code').props).toMatchObject({
      keyboardType: 'number-pad',
      textContentType: 'oneTimeCode',
      autoComplete: 'one-time-code',
    });
  });

  it('cannot be left while the code is being sent', async () => {
    const view = await open();
    await press('Continue with email');
    await type('Email', 'ada@example.com');
    let resolve: (value: unknown) => void = () => {};
    request.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    await press('Send code');

    expect(button('Back')).toBeDisabled();
    await press('Back');
    // The swipe and the hardware Back both go back through the router.
    await act(async () => router.back());
    await advance(100);
    expect(view.getPathname()).toBe('/auth/email');

    await act(async () => resolve(undefined));
    await advance(100);
    expect(view.getPathname()).toBe('/auth/code');
  });

  it('can be left again after a failed request', async () => {
    const view = await open();
    await press('Continue with email');
    await type('Email', 'ada@example.com');
    request.mockRejectedValueOnce(new TypeError('offline'));
    await press('Send code');

    expect(button('Back')).toBeEnabled();
    await press('Back');
    expect(view.getPathname()).toBe('/profile');
  });

  it.each([
    [apiError(429, 'too_many_codes'), 'Too many codes. Try again in an hour.'],
    [new TypeError('offline'), "Couldn't send the code. Try again."],
  ])('stays and says why: %s', async (error, message) => {
    const view = await open();
    await press('Continue with email');
    await type('Email', 'ada@example.com');
    request.mockRejectedValueOnce(error);
    await press('Send code');

    expect(view.getPathname()).toBe('/auth/email');
    expect(screen.getByText(message)).toBeOnTheScreen();
  });

  it('goes on to the code already sent, with the wait left', async () => {
    const view = await open();
    await press('Continue with email');
    await type('Email', 'ada@example.com');
    request.mockRejectedValueOnce(
      apiError(429, 'resend_too_soon', { retryAfterSec: 20 }),
    );
    await press('Send code');

    expect(view.getPathname()).toBe('/auth/code');
    expect(button('Resend in 20 s')).toBeDisabled();
  });
});

describe('resending', () => {
  it('counts down 60 s, then sends again and counts anew', async () => {
    await toCodeStep();
    expect(button('Resend in 60 s')).toBeDisabled();
    await advance(1000);
    expect(button('Resend in 59 s')).toBeDisabled();
    await advance(59_000);
    expect(button('Resend code')).toBeEnabled();

    request.mockResolvedValueOnce(undefined);
    await press('Resend code');
    expect(request).toHaveBeenCalledTimes(2);
    expect(button('Resend in 60 s')).toBeDisabled();
  });

  it('restarts from what the server says', async () => {
    await toCodeStep();
    await advance(60_000);
    request.mockRejectedValueOnce(
      apiError(429, 'resend_too_soon', { retryAfterSec: 42 }),
    );
    await press('Resend code');

    expect(button('Resend in 42 s')).toBeDisabled();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says when there were too many codes', async () => {
    await toCodeStep();
    await advance(60_000);
    request.mockRejectedValueOnce(apiError(429, 'too_many_codes'));
    await press('Resend code');

    expect(
      screen.getByText('Too many codes. Try again in an hour.'),
    ).toBeOnTheScreen();
  });
});

describe('the code', () => {
  it('submits by itself at the sixth digit, once', async () => {
    await toCodeStep();
    await type('Code', '12345');
    expect(request).toHaveBeenCalledTimes(1);

    request.mockReturnValueOnce(new Promise(() => {}));
    await type('Code', '123456');
    await type('Code', '1234567');

    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith(
      '/auth/email/verify',
      expect.objectContaining({
        body: JSON.stringify({ email: 'ada@example.com', code: '123456' }),
      }),
    );
  });

  it.each([
    [
      apiError(401, 'invalid_code', { triesLeft: 4 }),
      "That code isn't right. 4 tries left.",
    ],
    [
      apiError(401, 'invalid_code', { triesLeft: 1 }),
      "That code isn't right. 1 try left.",
    ],
    [
      apiError(401, 'invalid_code', { triesLeft: 0 }),
      'This code has expired. Send a new one.',
    ],
    [apiError(401, 'code_expired'), 'This code has expired. Send a new one.'],
    [new TypeError('offline'), "Couldn't sign you in. Try again."],
  ])('clears the field and says why: %s', async (error, message) => {
    const view = await toCodeStep();
    request.mockRejectedValueOnce(error);
    await type('Code', '123456');

    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(screen.getByLabelText('Code').props.value).toBe('');
    expect(view.getPathname()).toBe('/auth/code');
    expect(onDone).not.toHaveBeenCalled();
  });

  it.each(['/profile', '/calm'])(
    'for the same user: returns to %s and is done',
    async (opener) => {
      const view = await toCodeStep(opener);
      request.mockResolvedValueOnce(answer(false));
      await type('Code', '123456');

      await expect(loadTokens()).resolves.toMatchObject({
        accessToken: 'new-access',
      });
      expect(
        client.getQueryState(getMeControllerGetQueryKey())?.isInvalidated,
      ).toBe(true);
      expect(view.getPathname()).toBe(opener);
      expect(onDone).toHaveBeenCalledTimes(1);
    },
  );

  it('still returns there after Back during the check', async () => {
    const view = await toCodeStep('/calm');
    let resolve: (value: unknown) => void = () => {};
    request.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    await type('Code', '123456');
    await press('Back');
    await act(async () => resolve(answer(false)));
    await advance(100);

    expect(view.getPathname()).toBe('/calm');
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('for another account: starts again at `/`', async () => {
    const view = await toCodeStep();
    request.mockResolvedValueOnce(answer(true));
    await type('Code', '123456');

    expect(view.getPathname()).toBe('/');
    expect(replaced).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
  });
});
