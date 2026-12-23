import { describe, expect, it } from 'vitest';
import { applicationCodes, resolveApplicationCode } from './app-code';

describe('resolveApplicationCode', () => {
  it('defaults to Management for local development when no app is configured', () => {
    expect(resolveApplicationCode(undefined)).toBe('management');
    expect(resolveApplicationCode('')).toBe('management');
  });

  it('accepts every independently deployable application code', () => {
    for (const code of applicationCodes) {
      expect(resolveApplicationCode(code)).toBe(code);
    }
  });

  it('normalizes whitespace and case without changing the application identity', () => {
    expect(resolveApplicationCode('  POS  ')).toBe('pos');
    expect(resolveApplicationCode(' HRMS ')).toBe('hrms');
  });

  it('fails the build for a typo instead of silently shipping Management', () => {
    expect(() => resolveApplicationCode('point-of-sales')).toThrow(/Unsupported VITE_APP_CODE/);
  });
});
