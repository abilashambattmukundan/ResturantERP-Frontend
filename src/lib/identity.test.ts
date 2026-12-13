import { describe, expect, it } from 'vitest';
import { mapLicenseToApplicationAccess } from './identity';

describe('license-backed application access', () => {
  it('maps backend product interfaces and capabilities to the eight app codes', () => {
    const access = mapLicenseToApplicationAccess({
      status: 'Active',
      isEffectiveNow: true,
      interfaces: ['Management', 'Pos', 'Waiter', 'Kitchen', 'TokenDisplay', 'CustomerOrdering', 'Hrms'],
      capabilities: ['TableService', 'KitchenOperations', 'OrderTokenDisplay', 'OnlineOrdering', 'StaffManagement'],
    });
    const byCode = Object.fromEntries(access.map((item) => [item.applicationCode, item]));
    expect(byCode.management.isAccessEffective).toBe(true);
    expect(byCode.pos.isAccessEffective).toBe(true);
    expect(byCode.waiter.isAccessEffective).toBe(true);
    expect(byCode.kitchen.isAccessEffective).toBe(true);
    expect(byCode['token-display'].isAccessEffective).toBe(true);
    expect(byCode['online-ordering'].isAccessEffective).toBe(true);
    expect(byCode.hrms.isAccessEffective).toBe(true);
    expect(byCode.operations.isAccessEffective).toBe(false);
  });

  it('keeps an otherwise licensed interface unavailable when the signed license is not effective', () => {
    const [management] = mapLicenseToApplicationAccess({
      status: 'Suspended',
      isEffectiveNow: false,
      interfaces: ['Management'],
      capabilities: [],
    });
    expect(management.isAccessEffective).toBe(false);
  });

  it('requires all Operations capabilities instead of assuming Management implies Operations', () => {
    const [,,,,,, operations] = mapLicenseToApplicationAccess({
      status: 'Active',
      isEffectiveNow: true,
      interfaces: ['Management'],
      capabilities: ['InventoryManagement', 'Procurement'],
    });
    expect(operations.applicationCode).toBe('operations');
    expect(operations.isAccessEffective).toBe(false);
    expect(operations.features).toEqual(['inventoryManagement', 'procurement']);
  });
});
