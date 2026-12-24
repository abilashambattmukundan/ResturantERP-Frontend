import { describe, expect, it } from 'vitest';
import { createManagementUtcDateRange } from './management-date-range';

describe('Management branch-local calendar date range', () => {
  it('converts an inclusive India calendar range into an exclusive UTC end', () => {
    expect(createManagementUtcDateRange(
      '2026-12-23',
      '2026-12-23',
      'Asia/Kolkata',
    )).toEqual({
      fromUtc: '2026-12-22T18:30:00.000Z',
      toUtc: '2026-12-23T18:30:00.000Z',
      isValid: true,
    });
  });

  it('uses the branch time zone rather than the browser offset', () => {
    expect(createManagementUtcDateRange(
      '2026-12-23',
      '2026-12-23',
      'America/New_York',
    )).toEqual({
      fromUtc: '2026-12-23T05:00:00.000Z',
      toUtc: '2026-12-24T05:00:00.000Z',
      isValid: true,
    });
  });

  it('honours daylight-saving transitions when calculating the exclusive end', () => {
    const range = createManagementUtcDateRange(
      '2026-03-08',
      '2026-03-08',
      'America/New_York',
    );

    expect(range).toEqual({
      fromUtc: '2026-03-08T05:00:00.000Z',
      toUtc: '2026-03-09T04:00:00.000Z',
      isValid: true,
    });
    expect(Date.parse(range.toUtc!) - Date.parse(range.fromUtc!)).toBe(23 * 60 * 60 * 1000);
  });

  it('supports the 25-hour autumn daylight-saving day', () => {
    const range = createManagementUtcDateRange(
      '2026-11-01',
      '2026-11-01',
      'America/New_York',
    );

    expect(range.fromUtc).toBe('2026-11-01T04:00:00.000Z');
    expect(range.toUtc).toBe('2026-11-02T05:00:00.000Z');
    expect(Date.parse(range.toUtc!) - Date.parse(range.fromUtc!)).toBe(25 * 60 * 60 * 1000);
  });

  it('rejects invalid dates, invalid zones, skipped days and reversed windows', () => {
    expect(createManagementUtcDateRange('2026-02-30', '', 'Asia/Kolkata').isValid).toBe(false);
    expect(createManagementUtcDateRange('2026-12-24', '2026-12-23', 'Asia/Kolkata').isValid).toBe(false);
    expect(createManagementUtcDateRange('2026-12-23', '', 'Not/AZone').isValid).toBe(false);
    expect(createManagementUtcDateRange('2011-12-30', '', 'Pacific/Apia').isValid).toBe(false);
  });

  it('allows an unbounded date window without requiring a time zone', () => {
    expect(createManagementUtcDateRange('', '', 'Not/AZone')).toEqual({ isValid: true });
  });
});
