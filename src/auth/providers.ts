import * as AppleAuthentication from 'expo-apple-authentication';
import { Platform } from 'react-native';

import { loadGoogleSignin } from './load-google-signin';

export const appleAvailable = async (): Promise<boolean> =>
  Platform.OS === 'ios' && (await AppleAuthentication.isAvailableAsync());

// Android needs no client ID of its own: Google matches the app by its
// package name and signing key.
export const googleConfigured = (): boolean =>
  Boolean(
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID &&
    (Platform.OS !== 'ios' || process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID),
  );

let googleReady = false;

const google = () => {
  const client = loadGoogleSignin();
  if (!googleReady) {
    // The web client ID is the audience of the ID token the API verifies.
    client.configure({
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
      iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    });
    googleReady = true;
  }
  return client;
};

/** The body of `POST /auth/apple`, or `null` when the user cancelled. */
export const signInWithApple = async () => {
  try {
    const { identityToken, authorizationCode, fullName } =
      await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
    if (!identityToken || !authorizationCode) {
      throw new Error('Apple returned no identity token or code');
    }
    return {
      identityToken,
      authorizationCode,
      // The API rejects the other parts of Apple's name.
      fullName: fullName && {
        givenName: fullName.givenName,
        familyName: fullName.familyName,
      },
    };
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') {
      return null;
    }
    throw error;
  }
};

/** The body of `POST /auth/google`, or `null` when the user cancelled. */
export const signInWithGoogle = async () => {
  const client = google();
  // Android only: offers to install or update Play services.
  await client.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await client.signIn();
  if (response.type === 'cancelled') return null;
  const { idToken } = response.data;
  if (!idToken) throw new Error('Google returned no ID token');
  return { idToken };
};
