import { describe, expect, it } from 'vitest';
import {
  validateApiBaseUrl,
  validatePlatformAdminBuildConfig,
} from './deployment-config';

describe('validateApiBaseUrl', () => {
  it('allows a same-origin reverse-proxy path', () => {
    expect(validateApiBaseUrl('/api/v1', 'VITE_API_BASE_URL', 'production')).toBe('/api/v1');
    expect(validateApiBaseUrl('/restaurant/api/v1', 'VITE_API_BASE_URL', 'production'))
      .toBe('/restaurant/api/v1');
  });

  it('requires HTTPS for absolute production API URLs', () => {
    expect(validateApiBaseUrl('https://api.example.com/api/v1', 'VITE_API_BASE_URL', 'production'))
      .toBe('https://api.example.com/api/v1');
    expect(() => validateApiBaseUrl('http://api.example.com/api/v1', 'VITE_API_BASE_URL', 'production'))
      .toThrow(/must use HTTPS/);
  });

  it('allows localhost HTTP during development', () => {
    expect(validateApiBaseUrl('http://localhost:5000/api/v1', 'VITE_API_BASE_URL', 'development'))
      .toBe('http://localhost:5000/api/v1');
  });

  it('rejects embedded credentials and protocol-relative URLs', () => {
    expect(() => validateApiBaseUrl('https://user:pass@api.example.com/api/v1', 'VITE_API_BASE_URL', 'production'))
      .toThrow(/must not embed credentials/);
    expect(() => validateApiBaseUrl('//api.example.com/api/v1', 'VITE_API_BASE_URL', 'production'))
      .toThrow(/protocol-relative/);
  });

  it('defaults to the same-origin versioned API path', () => {
    expect(validateApiBaseUrl(undefined, 'VITE_API_BASE_URL', 'production')).toBe('/api/v1');
  });
});

describe('validatePlatformAdminBuildConfig', () => {
  const complete = {
    apiBaseUrl: 'https://provisioner.example.com/api/v1',
    tenantId: '11111111-1111-1111-1111-111111111111',
    clientId: '22222222-2222-2222-2222-222222222222',
    authority: 'https://login.microsoftonline.com/11111111-1111-1111-1111-111111111111/v2.0',
    scopes: 'api://22222222-2222-2222-2222-222222222222/access_as_user',
  };

  it('allows all administrator settings to remain unset for customer-only workspaces', () => {
    expect(() => validatePlatformAdminBuildConfig({
      apiBaseUrl: '', tenantId: '', clientId: '', authority: '', scopes: '',
    }, 'production')).not.toThrow();
  });

  it('rejects a partially configured administrator identity', () => {
    expect(() => validatePlatformAdminBuildConfig({
      ...complete,
      scopes: '',
    }, 'production')).toThrow(/settings are partial/);
  });

  it('accepts the tenant-derived authority when no explicit authority is supplied', () => {
    expect(() => validatePlatformAdminBuildConfig({
      ...complete,
      authority: '',
    }, 'production')).not.toThrow();
  });

  it('accepts an explicit HTTPS authority override', () => {
    expect(() => validatePlatformAdminBuildConfig(complete, 'production')).not.toThrow();
  });

  it('rejects an insecure provisioner URL in production', () => {
    expect(() => validatePlatformAdminBuildConfig({
      ...complete,
      apiBaseUrl: 'http://provisioner.example.com/api/v1',
    }, 'production')).toThrow(/must use HTTPS/);
  });

  it('rejects an insecure explicit authority override in production', () => {
    expect(() => validatePlatformAdminBuildConfig({
      ...complete,
      authority: 'http://login.example.com/tenant/v2.0',
    }, 'production')).toThrow(/must use HTTPS/);
  });
});
