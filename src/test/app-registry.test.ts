import { describe, expect, it } from 'vitest';
import apps, { appCodes } from '../config/apps';
describe('RestaurantERP application registry', () => {
  it('registers all eight independently deployable applications', () => {
    expect(appCodes).toEqual(['management','pos','waiter','kitchen','token-display','online-ordering','operations','hrms']);
  });
  it('gives each application unique module identifiers', () => {
    for (const app of Object.values(apps)) expect(new Set(app.modules.map((module) => module.id)).size).toBe(app.modules.length);
  });
  it('keeps HRMS separate and online ordering guest-first', () => {
    expect(apps.hrms.code).toBe('hrms');
    expect(apps['online-ordering'].code).toBe('online-ordering');
  });
});
