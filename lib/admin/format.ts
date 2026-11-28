/**
 * Formatting for the admin: Vietnamese conventions, times shown in Vietnam
 * time. Days are bucketed in UTC everywhere so the database series line up
 * with Vercel Analytics, which reports UTC days.
 */

const TZ = 'Asia/Ho_Chi_Minh';

export const fmtInt = (value: number) => new Intl.NumberFormat('vi-VN').format(value);

export const fmtCompact = (value: number) =>
  new Intl.NumberFormat('vi-VN', { notation: value >= 10_000 ? 'compact' : 'standard' }).format(
    value,
  );

export const fmtUsd = (value: number | null | undefined, digits = 4) =>
  value == null
    ? '—'
    : new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: digits,
      }).format(value);

export const fmtMs = (value: number | null | undefined) =>
  value == null ? '—' : value < 1000 ? `${value} ms` : `${(value / 1000).toFixed(1)} s`;

export const fmtDateTime = (value: Date | string) =>
  new Intl.DateTimeFormat('vi-VN', {
    timeZone: TZ,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));

export const fmtDay = (value: Date | string) =>
  new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC', day: '2-digit', month: '2-digit' }).format(
    new Date(value),
  );

export function fmtRelative(value: Date | string, now = Date.now()) {
  const seconds = Math.round((new Date(value).getTime() - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat('vi', { numeric: 'auto' });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ];
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return 'vừa xong';
}

/** YYYY-MM-DD for a UTC day offset from today (0 = today). */
export function utcDay(offset = 0, from = new Date()) {
  const day = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  day.setUTCDate(day.getUTCDate() + offset);
  return day.toISOString().slice(0, 10);
}

/** Every UTC day from `since` to `until`, inclusive. */
export function daysBetween(since: string, until: string) {
  const days: string[] = [];
  const cursor = new Date(`${since}T00:00:00Z`);
  const end = new Date(`${until}T00:00:00Z`);
  while (cursor <= end) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

export type Range = {
  days: 7 | 30;
  since: string;
  until: string;
  prevSince: string;
  prevUntil: string;
};

/** The selected window and the one before it, for deltas. Today counts. */
export function rangeFrom(param: string | string[] | undefined): Range {
  const days = param === '30' ? 30 : 7;
  return {
    days,
    since: utcDay(-(days - 1)),
    until: utcDay(0),
    prevSince: utcDay(-(2 * days - 1)),
    prevUntil: utcDay(-days),
  };
}

export const COUNTRY = new Intl.DisplayNames(['vi'], { type: 'region' });
export const countryName = (code: string | null | undefined) => {
  if (!code) return 'Không rõ';
  try {
    return COUNTRY.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
};

export const DEVICE: Record<string, string> = {
  desktop: 'Máy tính',
  mobile: 'Điện thoại',
  tablet: 'Máy tính bảng',
  bot: 'Bot',
};

export const LOCALE_LABEL: Record<string, string> = { en: 'EN', vi: 'VI', fr: 'FR' };
