import { render, screen } from '@testing-library/react-native';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { renderRouter } from 'expo-router/testing-library';

import { bootstrapSession } from './api/bootstrap';
import RootLayout from './app/_layout';
import Index from './app/index';

jest.mock('./api/bootstrap', () => {
  const bootstrapSession = jest.fn().mockResolvedValue(true);
  const { useQuery } = jest.requireActual('@tanstack/react-query');
  return {
    bootstrapSession,
    useBootstrap: () =>
      useQuery({ queryKey: ['bootstrap'], queryFn: bootstrapSession }),
  };
});

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: jest.fn(),
}));

jest.mock('expo-splash-screen', () => ({
  ...jest.requireActual('expo-splash-screen'),
  preventAutoHideAsync: jest.fn(),
  hide: jest.fn(),
}));

const fontState = jest.mocked(useFonts);

describe('root layout', () => {
  const hide = jest.mocked(SplashScreen.hide);

  beforeEach(() => hide.mockClear());

  it('keeps the splash screen up while the fonts load', async () => {
    fontState.mockReturnValue([false, null]);

    await render(<RootLayout />);

    expect(screen.toJSON()).toBeNull();
    expect(hide).not.toHaveBeenCalled();
  });

  it.each([
    ['have loaded', [true, null]],
    ['failed to load', [false, new Error('no font')]],
  ] as const)(
    'hides the splash screen and renders once the fonts %s',
    async (_, state) => {
      fontState.mockReturnValue([...state]);

      await renderRouter({ _layout: RootLayout, index: Index });

      expect(await screen.findByText('Menty')).toBeTruthy();
      expect(hide).toHaveBeenCalled();
      expect(bootstrapSession).toHaveBeenCalled();
    },
  );
});
