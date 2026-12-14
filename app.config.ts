import type { ConfigContext, ExpoConfig } from 'expo/config';

type Plugin = NonNullable<ExpoConfig['plugins']>[number];

// iOS returns from Google's sign-in page through the client ID written
// backwards. The plugin throws without it, so no ID means no plugin.
const googlePlugins = (): Plugin[] => {
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  if (!clientId) return [];
  const id = clientId.replace(/\.apps\.googleusercontent\.com$/, '');
  return [
    [
      '@react-native-google-signin/google-signin',
      { iosUrlScheme: `com.googleusercontent.apps.${id}` },
    ],
  ];
};

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Menty',
  slug: 'menty',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'menty',
  userInterfaceStyle: 'dark',
  backgroundColor: '#0B0B10',
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.menty.app',
    usesAppleSignIn: true,
  },
  android: {
    package: 'com.menty.app',
  },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-localization',
    ['expo-splash-screen', { backgroundColor: '#0B0B10' }],
    'expo-status-bar',
    'expo-secure-store',
    'expo-web-browser',
    [
      'expo-audio',
      {
        enableBackgroundPlayback: true,
        microphonePermission: false,
        recordAudioAndroid: false,
      },
    ],
    'expo-apple-authentication',
    ...googlePlugins(),
  ],
  experiments: {
    typedRoutes: true,
  },
});
