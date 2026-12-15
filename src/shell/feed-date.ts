import { getLocales } from 'expo-localization';

const format = (localDate: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${localDate}T00:00:00Z`).toLocaleDateString(
    getLocales()[0]?.languageTag ?? 'en',
    { ...options, timeZone: 'UTC' },
  );

const twoDigits = (value: number) => String(value).padStart(2, '0');

/** "Friday 16 October": a `YYYY-MM-DD` date in the device's locale. */
export function formatFeedDate(localDate: string): string {
  return format(localDate, { weekday: 'long', day: 'numeric', month: 'long' });
}

/** "Fri, 16 Oct". The comma is ours: ICU versions disagree about it. */
export function formatShortFeedDate(localDate: string): string {
  const weekday = format(localDate, { weekday: 'short' });
  return `${weekday}, ${format(localDate, { day: 'numeric', month: 'short' })}`;
}

/** "9 October 2026": the day of `instant` on the device. */
export function formatPublishedDate(instant: string): string {
  return new Date(instant).toLocaleDateString(
    getLocales()[0]?.languageTag ?? 'en',
    { day: 'numeric', month: 'long', year: 'numeric' },
  );
}

/** "October 2026": the month of `instant` on the device. */
export function formatMonthYear(instant: string): string {
  return new Date(instant).toLocaleDateString(
    getLocales()[0]?.languageTag ?? 'en',
    { month: 'long', year: 'numeric' },
  );
}

/** The device's date at `time`, as `YYYY-MM-DD`. */
export function localDay(time: number): string {
  const date = new Date(time);
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}

/** "20:30": the device's wall clock at `instant`, like the API's `deliveryTime`. */
export function localTime(instant: string): string {
  const date = new Date(instant);
  return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}
