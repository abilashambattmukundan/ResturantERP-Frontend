export type ManagementUtcDateRange = {
  fromUtc?: string;
  toUtc?: string;
  isValid: boolean;
};

type CalendarDate = {
  year: number;
  month: number;
  day: number;
};

function utcTimestamp(year: number, month: number, day: number): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return date.getTime();
}

function parseCalendarDate(value: string): CalendarDate | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;

  const date = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
  const probe = new Date(utcTimestamp(date.year, date.month, date.day));

  if (
    probe.getUTCFullYear() !== date.year ||
    probe.getUTCMonth() !== date.month - 1 ||
    probe.getUTCDate() !== date.day
  ) {
    return undefined;
  }

  return date;
}

function addCalendarDays(date: CalendarDate, days: number): CalendarDate {
  const next = new Date(utcTimestamp(date.year, date.month, date.day + days));
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

function dateKeyAt(timestamp: number, formatter: Intl.DateTimeFormat): string {
  const values = Object.fromEntries(
    formatter.formatToParts(new Date(timestamp))
      .filter(part => part.type !== 'literal')
      .map(part => [part.type, part.value]),
  ) as Record<string, string>;

  return [
    values.year.padStart(4, '0'),
    values.month.padStart(2, '0'),
    values.day.padStart(2, '0'),
  ].join('-');
}

/**
 * Returns the first instant belonging to a calendar date in an IANA time zone.
 * This handles 23/25-hour DST days and dates whose midnight is skipped; a
 * completely skipped calendar date is rejected rather than shifted silently.
 */
function calendarDateStartUtc(date: CalendarDate, timeZone: string): string | undefined {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      calendar: 'gregory',
      numberingSystem: 'latn',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const targetKey = [
      String(date.year).padStart(4, '0'),
      String(date.month).padStart(2, '0'),
      String(date.day).padStart(2, '0'),
    ].join('-');
    const nominalUtc = utcTimestamp(date.year, date.month, date.day);
    let low = nominalUtc - 36 * 60 * 60 * 1000;
    let high = nominalUtc + 36 * 60 * 60 * 1000;

    if (dateKeyAt(low, formatter) >= targetKey || dateKeyAt(high, formatter) < targetKey) {
      return undefined;
    }

    while (high - low > 1000) {
      const middle = Math.floor(((low + high) / 2) / 1000) * 1000;
      if (dateKeyAt(middle, formatter) >= targetKey) {
        high = middle;
      } else {
        low = middle;
      }
    }

    const firstSecond = Math.ceil(high / 1000) * 1000;
    return dateKeyAt(firstSecond, formatter) === targetKey
      ? new Date(firstSecond).toISOString()
      : undefined;
  } catch {
    return undefined;
  }
}

export function createManagementUtcDateRange(
  fromDate: string,
  toDate: string,
  timeZone: string,
): ManagementUtcDateRange {
  if (!fromDate && !toDate) return { isValid: true };

  const parsedFrom = fromDate ? parseCalendarDate(fromDate) : undefined;
  const parsedTo = toDate ? parseCalendarDate(toDate) : undefined;

  if ((fromDate && !parsedFrom) || (toDate && !parsedTo)) {
    return { isValid: false };
  }

  const fromUtc = parsedFrom ? calendarDateStartUtc(parsedFrom, timeZone) : undefined;
  const toUtc = parsedTo
    ? calendarDateStartUtc(addCalendarDays(parsedTo, 1), timeZone)
    : undefined;

  if ((parsedFrom && !fromUtc) || (parsedTo && !toUtc)) {
    return { isValid: false };
  }

  if (fromUtc && toUtc && Date.parse(toUtc) <= Date.parse(fromUtc)) {
    return { isValid: false };
  }

  return { fromUtc, toUtc, isValid: true };
}
