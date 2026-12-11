import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { I18nextProvider } from 'react-i18next';

import { onSessionReplaced } from '../api/http';
import { useBootstrap } from '../api/bootstrap';
import { i18n } from '../i18n';
import { PlayerProvider } from '../player/player';
import { fonts } from '../theme/fonts';
import { theme } from '../theme/tokens';
import { Splash } from '../ui/splash';
import { UsageProvider } from '../usage/usage-provider';

/** The splash gives way after this long, whatever the launch is waiting on. */
const SPLASH_MAX_MS = 15_000;

void SplashScreen.preventAutoHideAsync();

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: theme.color.action.primary,
    background: theme.color.bg.base,
    card: theme.color.bg.base,
    text: theme.color.text.primary,
  },
};

function App() {
  const [loaded, error] = useFonts(fonts);
  // Settled, not successful: offline, the app still opens, and the first
  // request signs in by itself.
  const { isFetched: sessionSettled } = useBootstrap();
  // A font that fails to load must not leave the app on the splash screen:
  // it starts with the system font instead.
  const [timedOut, setTimedOut] = useState(false);
  const ready = ((loaded || error !== null) && sessionSettled) || timedOut;

  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), SPLASH_MAX_MS);
    return () => clearTimeout(timer);
  }, []);

  // The native splash screen is only a colour: hand over to ours at once.
  useEffect(() => {
    SplashScreen.hide();
  }, []);

  if (!ready) return <Splash />;

  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider value={navigationTheme}>
        <UsageProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false }} />
        </UsageProvider>
      </ThemeProvider>
    </I18nextProvider>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());

  // A replaced session is a new user: nothing cached may carry over, and the
  // mounted queries (the launch bootstrap included) fetch again at once.
  useEffect(
    () => onSessionReplaced(() => void queryClient.resetQueries()),
    [queryClient],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <PlayerProvider>
        <App />
      </PlayerProvider>
    </QueryClientProvider>
  );
}
