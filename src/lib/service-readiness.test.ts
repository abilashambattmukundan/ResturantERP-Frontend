import { describe, expect, it } from 'vitest';
import { buildReadinessUrl } from './service-readiness';

describe('buildReadinessUrl', () => {
  it('removes the API version suffix from an absolute API URL', () => {
    expect(buildReadinessUrl('https://api.example.com/api/v1', 'https://app.example.com'))
      .toBe('https://api.example.com/health/ready');
  });

  it('preserves a reverse-proxy path prefix', () => {
    expect(buildReadinessUrl('https://example.com/restaurant/api/v1/', 'https://app.example.com'))
      .toBe('https://example.com/restaurant/health/ready');
  });

  it('resolves the local relative API path against the application origin', () => {
    expect(buildReadinessUrl('/api/v1', 'http://localhost:5173'))
      .toBe('http://localhost:5173/health/ready');
  });

  it('keeps a configured API root without an api version suffix', () => {
    expect(buildReadinessUrl('https://api.example.com/restaurant', 'https://app.example.com'))
      .toBe('https://api.example.com/restaurant/health/ready');
  });
});
