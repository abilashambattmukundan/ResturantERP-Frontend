import { describe, expect, it } from 'vitest';
import {
  branchSchema,
  createUserSchema,
  diningAreaPriceSchema,
  diningAreaSchema,
  diningTableSchema,
  productSchema,
} from './management-schemas';

describe('management validation schemas', () => {
  it('requires a valid email, display name, temporary password and UUID branch grants', () => {
    expect(createUserSchema.safeParse({ email: 'not-an-email', displayName: 'Cashier', password: 'short', role: 'Cashier', branchIds: [] }).success).toBe(false);
    expect(createUserSchema.safeParse({ email: 'cashier@example.test', displayName: 'Cashier', password: 'a secure temporary password', role: 'Cashier', branchIds: [] }).success).toBe(true);
  });

  it('validates product identifiers, fulfilment and preparation bounds', () => {
    const product = {
      categoryId: 'a2f4d3a2-8e9f-4c6b-8b6f-2e6c9d4a1f10',
      baseUnitId: 'b2f4d3a2-8e9f-4c6b-8b6f-2e6c9d4a1f10',
      taxProfileId: null,
      sku: 'MEAL-01',
      name: 'Meal',
      description: null,
      fulfilmentType: 'KitchenPrepared',
      kind: 'Standard',
      trackBatch: false,
      trackExpiry: false,
      preparationInstructions: null,
      estimatedPreparationMinutes: 12,
    };
    expect(productSchema.safeParse(product).success).toBe(true);
    expect(productSchema.safeParse({ ...product, estimatedPreparationMinutes: 0 }).success).toBe(false);
  });

  it('requires a complete branch address and timezone', () => {
    const branch = {
      name: 'Central',
      code: 'CTR',
      address: { addressLine1: '1 Main Road', addressLine2: null, city: 'Kozhikode', state: 'Kerala', postalCode: '673001', countryCode: 'IN' },
      timeZoneId: 'Asia/Kolkata',
      businessHours: null,
    };
    expect(branchSchema.safeParse(branch).success).toBe(true);
    expect(branchSchema.safeParse({ ...branch, address: { ...branch.address, countryCode: 'IND' } }).success).toBe(false);
  });

  it('validates dining area, table and area-price boundaries', () => {
    expect(diningAreaSchema.safeParse({ code: 'AC', name: 'AC Room', description: null, floorOrSection: null, displayOrder: 0 }).success).toBe(true);
    expect(diningTableSchema.safeParse({ diningAreaId: 'a2f4d3a2-8e9f-4c6b-8b6f-2e6c9d4a1f10', tableCode: 'A1', seatingCapacity: 2, displayOrder: 0, qrIdentifier: null }).success).toBe(true);
    expect(diningAreaPriceSchema.safeParse({ productId: 'a2f4d3a2-8e9f-4c6b-8b6f-2e6c9d4a1f10', variantId: null, currencyCode: 'INR', amount: 99, effectiveFromUtc: new Date().toISOString(), effectiveToUtc: null }).success).toBe(true);
    expect(diningAreaPriceSchema.safeParse({ productId: 'invalid', variantId: null, currencyCode: 'INR', amount: 0, effectiveFromUtc: 'now', effectiveToUtc: null }).success).toBe(false);
  });
});
