import { describe, expect, it } from 'vitest';
import { getManagementCalendarDate } from './management-calendar-date';

describe('Management branch calendar date', () => {
  it('uses the branch day when it has already rolled over ahead of UTC', () => {
    expect(getManagementCalendarDate(
      'Pacific/Kiritimati',
      new Date('2026-12-23T12:30:00.000Z'),
    )).toBe('2026-12-24');
  });

  it('does not advance the branch day before its local midnight', () => {
    expect(getManagementCalendarDate(
      'America/Los_Angeles',
      new Date('2026-12-23T01:00:00.000Z'),
    )).toBe('2026-12-22');
  });

  it('uses the India calendar date for an Indian branch', () => {
    expect(getManagementCalendarDate(
      'Asia/Kolkata',
      new Date('2026-12-23T20:00:00.000Z'),
    )).toBe('2026-12-24');
  });

  it('rejects an invalid branch time zone rather than silently shifting the date', () => {
    expect(() => getManagementCalendarDate(
      'Not/AZone',
      new Date('2026-12-23T12:30:00.000Z'),
    )).toThrow();
  });
});
