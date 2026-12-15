import type { TextStyle } from 'react-native';

import type { FontFamily } from './fonts';

// A custom font has one family per weight, and Android ignores `fontWeight` for it,
// so a weight is chosen by family name.
const sans = {
  light: 'Geist_300Light',
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
} as const satisfies Record<string, FontFamily>;

const display = {
  semibold: 'Syne_600SemiBold',
  bold: 'Syne_700Bold',
} as const satisfies Record<string, FontFamily>;

/** `tracking` is Figma's letter spacing, a percentage of the font size. */
function textStyle(
  fontFamily: FontFamily,
  fontSize: number,
  lineHeight: number,
  tracking = 0,
) {
  return {
    fontFamily,
    fontSize,
    lineHeight,
    letterSpacing: (fontSize * tracking) / 100,
  } satisfies TextStyle;
}

const brand = '#C8C3EC';
const primary = '#F3F3F7';
const secondary = '#8D8C9A';
const onBrand = '#1A1830';

export const theme = {
  color: {
    bg: {
      base: '#0B0B10',
      surface: '#15151C',
      surfaceRaised: '#1D1D26',
      brand,
      scrim: '#00000099',
    },
    action: { primary: brand, secondary: '#FFFFFF14' },
    text: {
      brand,
      primary,
      secondary,
      onBrand,
      onInverse: '#0B0B10',
      onGlow: '#FFFFFF',
      onGlowSecondary: '#FFFFFFC7',
      danger: '#F2574A',
    },
    icon: { active: brand, primary, secondary, onBrand },
    glass: { fillStrong: '#FFFFFF24' },
    border: { avatar: '#FFFFFF52' },
    mood: { good: '#9FE0CB' },
    gradient: {
      haze: '#B4A6FF',
      light: '#0CB082',
      mixed: '#FF9414',
      heavy: '#F2574A',
    },
  },
  space: { '2xs': 4, xs: 8, sm: 12, md: 16, xl: 24 },
  layout: { gutter: 16 },
  radius: { sm: 12, card: 20, full: 999 },
  font: { sans, data: sans, display },
  type: {
    displayBalance: textStyle(display.bold, 72, 72, -2),
    displayUnit: textStyle(display.bold, 28, 28, -2),
    displayEstimate: textStyle(sans.light, 48, 48),
    displayTitle: textStyle(display.semibold, 28, 32, -2),
    displayValue: textStyle(display.bold, 40, 44, -2),
    voiceS: textStyle(display.semibold, 19, 24, -1),
    headingL: textStyle(sans.semibold, 22, 28, -1.5),
    headingM: textStyle(sans.semibold, 20, 26, -1),
    bodyQuote: textStyle(sans.regular, 19, 26),
    bodyM: textStyle(sans.regular, 16, 24),
    bodyMStrong: textStyle(sans.medium, 16, 24),
    bodyS: textStyle(sans.regular, 14, 20),
    labelButton: textStyle(sans.semibold, 16, 20),
    labelM: textStyle(sans.medium, 14, 18),
    labelS: textStyle(sans.medium, 13, 16),
    labelXS: {
      ...textStyle(sans.medium, 11, 14, 8),
      textTransform: 'uppercase',
    },
    labelTab: textStyle(sans.semibold, 10, 12, 1),
    dataS: textStyle(sans.regular, 13, 16),
  },
} as const;

export type Theme = typeof theme;
