import Constants from 'expo-constants';
import { getCalendars, getLocales } from 'expo-localization';
import { Platform } from 'react-native';

import type { AnonymousSignInRequest } from './generated/model';

export const deviceTimeZone = (): string =>
  getCalendars()[0]?.timeZone ?? 'UTC';

// The API takes up to 16 characters: Unicode extensions ("-u-...") go first.
const deviceLocale = (): string =>
  (getLocales()[0]?.languageTag ?? 'en-US').split('-u-')[0].slice(0, 16);

export const deviceInfo = (): AnonymousSignInRequest => ({
  platform: Platform.OS === 'android' ? 'android' : 'ios',
  appVersion: Constants.expoConfig?.version ?? '0.0.0',
  // `Platform.Version` is the API level on Android, not the OS version.
  osVersion: String(
    Platform.OS === 'android' ? Platform.constants.Release : Platform.Version,
  ),
  timezone: deviceTimeZone(),
  locale: deviceLocale(),
});
