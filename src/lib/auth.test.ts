import { beforeEach, describe, expect, it, vi } from 'vitest';

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('axios', () => ({ default: { create: vi.fn(() => ({ post })) } }));
vi.mock('@azure/msal-browser', () => ({
  PublicClientApplication: class {
    initialize = vi.fn().mockResolvedValue(undefined);
    handleRedirectPromise = vi.fn().mockResolvedValue(null);
    getActiveAccount = vi.fn().mockReturnValue(null);
    setActiveAccount = vi.fn();
    loginRedirect = vi.fn();
    acquireTokenSilent = vi.fn();
    acquireTokenRedirect = vi.fn();
    logoutRedirect = vi.fn();
  },
}));

import { clearLocalSession, currentAuthKind, restoreStaffSession, signInStaff } from './auth';

describe('RestaurantERP-managed web authentication', () => {
  beforeEach(() => {
    post.mockReset();
    clearLocalSession();
  });

  it('authenticates restaurant staff using the ERP credential endpoint, not Entra', async () => {
    post.mockResolvedValueOnce({ data: { accessToken: 'staff-access-token', expiresAtUtc: '2099-01-01T00:00:00.000Z' } });

    await signInStaff('  CASHIER@EXAMPLE.COM ', 'correct horse battery staple', 'pos');

    expect(post).toHaveBeenCalledWith('/auth/staff/login', {
      email: 'cashier@example.com',
      password: 'correct horse battery staple',
      applicationCode: 'pos',
    });
    expect(currentAuthKind()).toBe('staff');
  });

  it('restores the staff session using the httpOnly refresh-cookie endpoint', async () => {
    post.mockResolvedValueOnce({ data: { accessToken: 'rotated-access-token', expiresAtUtc: '2099-01-01T00:00:00.000Z' } });

    await expect(restoreStaffSession()).resolves.toBe(true);
    expect(post).toHaveBeenCalledWith('/auth/staff/refresh', { applicationCode: 'management' });
    expect(currentAuthKind()).toBe('staff');
  });

  it('rejects an invalid login response without creating an authenticated session', async () => {
    post.mockResolvedValueOnce({ data: {} });

    await expect(signInStaff('staff@example.com', 'wrong-password', 'management'))
      .rejects.toThrow('invalid session');
    expect(currentAuthKind()).toBe('anonymous');
  });

  it('does not silently restore a session when refresh fails', async () => {
    post.mockRejectedValueOnce(new Error('refresh cookie missing'));

    await expect(restoreStaffSession()).resolves.toBe(false);
    expect(currentAuthKind()).toBe('anonymous');
  });
});
