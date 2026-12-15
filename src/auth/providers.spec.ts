import { Platform } from 'react-native';

import {
  appleAvailable,
  googleConfigured,
  signInWithApple,
  signInWithGoogle,
} from './providers';

jest.mock('expo-apple-authentication');
jest.mock('@react-native-google-signin/google-signin');

const apple = jest.requireMock('expo-apple-authentication');
const { GoogleSignin } = jest.requireMock(
  '@react-native-google-signin/google-signin',
);

beforeEach(() => {
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web-client-id';
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = 'ios-client-id';
});

afterEach(() => {
  delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  jest.restoreAllMocks();
});

describe('appleAvailable', () => {
  it('asks the device on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await expect(appleAvailable()).resolves.toBe(true);
    apple.isAvailableAsync.mockResolvedValueOnce(false);
    await expect(appleAvailable()).resolves.toBe(false);
  });

  it('is false on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await expect(appleAvailable()).resolves.toBe(false);
  });
});

describe('googleConfigured', () => {
  it.each([
    'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID',
    'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID',
  ])('needs %s on iOS', (name) => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    expect(googleConfigured()).toBe(true);
    delete process.env[name];
    expect(googleConfigured()).toBe(false);
  });

  it('needs only the web client ID on Android', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
    expect(googleConfigured()).toBe(true);
    delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    expect(googleConfigured()).toBe(false);
  });
});

describe('signInWithApple', () => {
  it('returns what the API takes', async () => {
    await expect(signInWithApple()).resolves.toEqual({
      identityToken: 'apple-identity-token',
      authorizationCode: 'apple-code',
      fullName: { givenName: 'Ada', familyName: 'Lovelace' },
    });
  });

  it('returns null when the user cancels', async () => {
    apple.signInAsync.mockRejectedValueOnce(
      Object.assign(new Error('canceled'), { code: 'ERR_REQUEST_CANCELED' }),
    );
    await expect(signInWithApple()).resolves.toBeNull();
  });

  it('throws on any other failure', async () => {
    apple.signInAsync.mockRejectedValueOnce(new Error('failed'));
    await expect(signInWithApple()).rejects.toThrow('failed');
  });
});

describe('signInWithGoogle', () => {
  it('returns the ID token, configuring Google only once', async () => {
    await expect(signInWithGoogle()).resolves.toEqual({
      idToken: 'google-id-token',
    });
    await signInWithGoogle();
    expect(GoogleSignin.configure.mock.calls).toEqual([
      [
        {
          webClientId: 'web-client-id',
          iosClientId: 'ios-client-id',
        },
      ],
    ]);
  });

  it('returns null when the user cancels', async () => {
    GoogleSignin.signIn.mockResolvedValueOnce({
      type: 'cancelled',
      data: null,
    });
    await expect(signInWithGoogle()).resolves.toBeNull();
  });

  it('throws without an ID token', async () => {
    GoogleSignin.signIn.mockResolvedValueOnce({
      type: 'success',
      data: { idToken: null },
    });
    await expect(signInWithGoogle()).rejects.toThrow('no ID token');
  });
});
