export type ManagementReportRange = {
  from: string;
  to: string;
};

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function toLocalDateTimeInput(value: Date): string {
  return [
    value.getFullYear(),
    '-',
    pad(value.getMonth() + 1),
    '-',
    pad(value.getDate()),
    'T',
    pad(value.getHours()),
    ':',
    pad(value.getMinutes()),
  ].join('');
}

export function createDefaultManagementReportRange(now = new Date()): ManagementReportRange {
  const to = new Date(now);
  const from = new Date(now);
  from.setDate(from.getDate() - 29);
  from.setHours(0, 0, 0, 0);

  return {
    from: toLocalDateTimeInput(from),
    to: toLocalDateTimeInput(to),
  };
}

export function isValidManagementReportRange(from: string, to: string): boolean {
  if (!from || !to) return false;
  const fromTime = new Date(from).getTime();
  const toTime = new Date(to).getTime();

  return Number.isFinite(fromTime) &&
    Number.isFinite(toTime) &&
    toTime > fromTime &&
    toTime - fromTime <= 366 * 24 * 60 * 60 * 1000;
}

export function toUtcDateTime(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}
