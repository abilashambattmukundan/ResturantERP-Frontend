import { describe, expect, it } from 'vitest';
import {
  createDefaultManagementReportRange,
  isValidManagementReportRange,
  toLocalDateTimeInput,
  toUtcDateTime,
} from './management-report-range';

describe('Management report range helpers', () => {
  it('creates a default 30-day window in local browser time', () => {
    const now = new Date(2026, 11, 23, 15, 30, 0);
    const range = createDefaultManagementReportRange(now);

    expect(range.from).toBe(toLocalDateTimeInput(new Date(2026, 10, 24, 0, 0, 0)));
    expect(range.to).toBe('2026-12-23T15:30');
    expect(isValidManagementReportRange(range.from, range.to)).toBe(true);
  });

  it('rejects empty, reversed and overlong windows', () => {
    expect(isValidManagementReportRange('', '2026-12-23T10:00')).toBe(false);
    expect(isValidManagementReportRange('2026-12-23T10:00', '2026-12-23T10:00')).toBe(false);
    expect(isValidManagementReportRange('2026-12-23T11:00', '2026-12-23T10:00')).toBe(false);
    expect(isValidManagementReportRange('2025-12-21T00:00', '2026-12-23T00:00')).toBe(false);
  });

  it('converts local datetime input to an ISO UTC timestamp', () => {
    const value = '2026-12-23T10:15';
    expect(toUtcDateTime(value)).toBe(new Date(value).toISOString());
    expect(toUtcDateTime('')).toBeUndefined();
    expect(toUtcDateTime('not-a-date')).toBeUndefined();
  });
});
