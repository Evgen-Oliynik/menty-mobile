import { Geist_300Light } from '@expo-google-fonts/geist/300Light';
import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { Geist_400Regular_Italic } from '@expo-google-fonts/geist/400Regular_Italic';
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { Geist_600SemiBold } from '@expo-google-fonts/geist/600SemiBold';
import { Geist_600SemiBold_Italic } from '@expo-google-fonts/geist/600SemiBold_Italic';
import { Syne_600SemiBold } from '@expo-google-fonts/syne/600SemiBold';
import { Syne_700Bold } from '@expo-google-fonts/syne/700Bold';

/** Everything `expo-font` loads at launch. The keys are the family names. */
export const fonts = {
  Geist_300Light,
  Geist_400Regular,
  Geist_400Regular_Italic,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_600SemiBold_Italic,
  Syne_600SemiBold,
  Syne_700Bold,
};

export type FontFamily = keyof typeof fonts;
