import appConfig from '../app.config';

afterEach(() => {
  delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
});

const plugins = (iosClientId: string) => {
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = iosClientId;
  return appConfig({ config: {} } as Parameters<typeof appConfig>[0]).plugins;
};

const google = '@react-native-google-signin/google-signin';

it('derives the iOS URL scheme from the Google client ID', () => {
  expect(plugins('123-abc.apps.googleusercontent.com')).toContainEqual([
    google,
    { iosUrlScheme: 'com.googleusercontent.apps.123-abc' },
  ]);
});

it('leaves the Google plugin out without a client ID', () => {
  expect(JSON.stringify(plugins(''))).not.toContain(google);
});
