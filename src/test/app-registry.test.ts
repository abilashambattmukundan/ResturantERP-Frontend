import { describe, expect, it } from 'vitest';
import apps, { appCodes } from '../config/apps';
import { getModuleRouteEntries, resolveModuleRouteTarget } from '../config/module-routes';

describe('RestaurantERP application registry', () => {
  it('registers all eight independently deployable applications', () => {
    expect(appCodes).toEqual(['management','pos','waiter','kitchen','token-display','online-ordering','operations','hrms']);
  });

  it('gives each application unique module identifiers', () => {
    for (const app of Object.values(apps)) {
      expect(new Set(app.modules.map(module => module.id)).size).toBe(app.modules.length);
    }
  });

  it('keeps HRMS separate and online ordering guest-first', () => {
    expect(apps.hrms.code).toBe('hrms');
    expect(apps['online-ordering'].code).toBe('online-ordering');
  });

  it('maps every staff application module to an explicit feature route', () => {
    const staffApps = Object.values(apps).filter(app => app.code !== 'online-ordering');

    for (const app of staffApps) {
      const configuredIds = app.modules.map(module => module.id).sort();
      const mappedIds = getModuleRouteEntries(app.code).map(([moduleId]) => moduleId).sort();

      expect(mappedIds, app.code + ' must expose every configured sidebar module').toEqual(configuredIds);
      for (const module of app.modules) {
        expect(
          resolveModuleRouteTarget(app.code, module.id),
          app.code + '/' + module.id + ' must not fall through to the generic implementation page',
        ).not.toBeNull();
      }
    }
  });

  it('uses dedicated destinations for previously misrouted workflows', () => {
    expect(resolveModuleRouteTarget('waiter', 'floor')).toBe('waiter-floor');
    expect(resolveModuleRouteTarget('waiter', 'requests')).toBe('waiter-guest-requests');
    expect(resolveModuleRouteTarget('kitchen', 'queue')).toBe('kitchen-board');
    expect(resolveModuleRouteTarget('kitchen', 'completed')).toBe('kitchen-board');
    expect(resolveModuleRouteTarget('kitchen', 'stations')).toBe('kitchen-board');
    expect(resolveModuleRouteTarget('token-display', 'settings')).toBe('token-display-settings');
    expect(resolveModuleRouteTarget('operations', 'pulse')).toBe('operations-pulse');
    expect(resolveModuleRouteTarget('operations', 'bank-reconciliation')).toBe('operations-bank-reconciliation');
    expect(resolveModuleRouteTarget('operations', 'payment-settlements')).toBe('operations-payment-settlements');
    expect(resolveModuleRouteTarget('pos', 'cash-sessions')).toBe('pos-cash-sessions');
  });

  it('does not claim that anonymous guest ordering is a staff-shell module route', () => {
    expect(getModuleRouteEntries('online-ordering')).toEqual([]);
    expect(resolveModuleRouteTarget('online-ordering', 'menu')).toBeNull();
  });
});
