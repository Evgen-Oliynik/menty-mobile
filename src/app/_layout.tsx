import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { I18nextProvider } from 'react-i18next';

import { useBootstrap } from '../api/bootstrap';
import { i18n } from '../i18n';
import { fonts } from '../theme/fonts';
import { theme } from '../theme/tokens';

void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

// Nothing waits for it yet: a request made first signs in by itself.
function LaunchSession() {
  useBootstrap();
  return null;
}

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

export default function RootLayout() {
  const [loaded, error] = useFonts(fonts);
  // A font that fails to load must not leave the app on the splash screen:
  // it starts with the system font instead.
  const ready = loaded || error !== null;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <LaunchSession />
      <I18nextProvider i18n={i18n}>
        <ThemeProvider value={navigationTheme}>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false }} />
        </ThemeProvider>
      </I18nextProvider>
    </QueryClientProvider>
  );
}
