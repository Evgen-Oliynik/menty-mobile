import { getLocales } from 'expo-localization';

/** "Friday 16 October": a `YYYY-MM-DD` date in the device's locale. */
export function formatFeedDate(localDate: string): string {
  const locale = getLocales()[0]?.languageTag ?? 'en';
  return new Date(`${localDate}T00:00:00Z`).toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}
