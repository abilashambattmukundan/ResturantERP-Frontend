import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, publicApi } from '../../../lib/api';
import { tokenDisplayService } from './token-display-api';

vi.mock('../../../lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn() },
  publicApi: { get: vi.fn() },
}));

describe('token display API service', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads branch screen settings', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { branchId: 'branch-2', headerText: 'Now serving' } } as never);
    await tokenDisplayService.getScreenSettings('branch-2');
    expect(api.get).toHaveBeenCalledWith('/branches/branch-2/token-display/settings');
  });

  it('updates branch screen settings', async () => {
    const settings = {
      headerText: 'Ready',
      subheaderText: 'Check your number',
      footerText: 'Thank you',
      accentColor: '#2563EB',
      backgroundColor: '#111827',
      textColor: '#F9FAFB',
      layoutStyle: 'list' as const,
      showEstimatedWait: true,
      estimatedWaitMinutes: 25,
      refreshIntervalSeconds: 15,
    };
    vi.mocked(api.put).mockResolvedValue({ data: { branchId: 'branch-2', ...settings } } as never);
    await tokenDisplayService.updateScreenSettings('branch-2', settings);
    expect(api.put).toHaveBeenCalledWith('/branches/branch-2/token-display/settings', settings);
  });

  it('requests active orders from the selected branch', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { orders: [] } } as never);
    await tokenDisplayService.tokenDisplayOrders('branch-2');
    expect(api.get).toHaveBeenCalledWith('/branches/branch-2/token-display/active-orders');
  });

  it('lists devices without returning credentials', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { devices: [{ id: 'device-1', name: 'Front', isActive: true, lastSeenAtUtc: null, lastRotatedAtUtc: '2026-12-15T00:00:00Z', credentialExpiresAtUtc: '2027-03-15T00:00:00Z' }] } } as never);
    await tokenDisplayService.listDevices('branch-2');
    expect(api.get).toHaveBeenCalledWith('/branches/branch-2/token-display/devices');
  });

  it('provisions a named display device', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'device-1', credential: 'one-time' } } as never);
    await tokenDisplayService.provisionDevice('branch-2', 'Front display');
    expect(api.post).toHaveBeenCalledWith('/branches/branch-2/token-display/devices', { name: 'Front display' });
  });

  it('rotates a device credential through the authenticated management endpoint', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'device-1', credential: 'rotated-once' } } as never);
    await tokenDisplayService.rotateDeviceCredential('branch-2', 'device-1');
    expect(api.post).toHaveBeenCalledWith('/branches/branch-2/token-display/devices/device-1/rotate');
  });

  it('revokes a device through the authenticated management endpoint', async () => {
    vi.mocked(api.patch).mockResolvedValue({} as never);
    await tokenDisplayService.revokeDevice('branch-2', 'device-1');
    expect(api.patch).toHaveBeenCalledWith('/branches/branch-2/token-display/devices/device-1/revoke');
  });

  it('sends the device credential only in the public kiosk request header', async () => {
    vi.mocked(publicApi.get).mockResolvedValue({ data: { orders: [] } } as never);
    await tokenDisplayService.publicOrders('branch-2', 'secret-key');
    expect(publicApi.get).toHaveBeenCalledWith(
      '/public/branches/branch-2/token-display/orders',
      { headers: { 'X-Token-Display-Key': 'secret-key' } },
    );
  });
});
