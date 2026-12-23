export function getManagementCalendarDate(
  timeZoneId?: string,
  instant: Date = new Date(),
): string {
  const formatter = new Intl.DateTimeFormat('en-US', {
    ...(timeZoneId ? { timeZone: timeZoneId } : {}),
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(instant).reduce<Record<string, string>>((result, part) => {
    if (part.type !== 'literal') result[part.type] = part.value;
    return result;
  }, {});

  return [
    (parts.year ?? '').padStart(4, '0'),
    (parts.month ?? '').padStart(2, '0'),
    (parts.day ?? '').padStart(2, '0'),
  ].join('-');
}
