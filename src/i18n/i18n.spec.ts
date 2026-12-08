import { getLocales } from 'expo-localization';

jest.mock('expo-localization', () => ({
  getLocales: jest.fn(() => [{ languageCode: 'uk' }]),
}));

describe('i18n', () => {
  it('shows English on a device set to another language', () => {
    const { i18n } = jest.requireActual<typeof import('.')>('.');

    expect(getLocales).toHaveBeenCalled();
    expect(i18n.t('app.name')).toBe('Menty');
  });
});
