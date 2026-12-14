import appConfig from '../../app.config';
import { fonts } from './fonts';
import { theme } from './tokens';

describe('theme', () => {
  it('keeps the token values', () => {
    expect(theme).toMatchSnapshot();
  });

  it('uses only fonts that are loaded at launch', () => {
    for (const style of Object.values(theme.type)) {
      expect(fonts).toHaveProperty(style.fontFamily);
    }
  });

  it('matches the native dark background in app.config.ts', () => {
    const expo = appConfig({ config: {} } as Parameters<typeof appConfig>[0]);
    expect(expo.userInterfaceStyle).toBe('dark');
    expect(expo.backgroundColor).toBe(theme.color.bg.base);
    expect(expo.plugins).toContainEqual([
      'expo-splash-screen',
      { backgroundColor: theme.color.bg.base },
    ]);
  });
});
