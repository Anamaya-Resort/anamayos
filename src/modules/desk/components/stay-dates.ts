import { formatDay } from '@/components/shared/date-picker';

/** "Dec 12-19" in one month, "Dec 26 - Jan 3" across months. */
export function stayRange(checkIn: string, checkOut: string, locale: string) {
  const month = (d: string) => formatDay(d, locale, { month: 'short' });
  const day = (d: string) => Number(d.slice(8, 10));
  return checkIn.slice(0, 7) === checkOut.slice(0, 7)
    ? `${month(checkIn)} ${day(checkIn)}-${day(checkOut)}`
    : `${month(checkIn)} ${day(checkIn)} - ${month(checkOut)} ${day(checkOut)}`;
}

/** "2026", or "2026-2027" when the stay crosses New Year. */
export function stayYears(checkIn: string, checkOut: string) {
  const a = checkIn.slice(0, 4);
  const b = checkOut.slice(0, 4);
  return a === b ? a : `${a}-${b}`;
}
