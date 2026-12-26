import { z } from 'zod';

export const createUserSchema = z.object({
  email: z.string().trim().email().max(320),
  displayName: z.string().trim().min(1).max(200),
  password: z.string().min(12).max(128),
  role: z.string().min(1),
  branchIds: z.array(z.string().uuid()),
});

export const productSchema = z.object({
  categoryId: z.string().uuid(),
  baseUnitId: z.string().uuid(),
  taxProfileId: z.string().uuid().nullable(),
  sku: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(160),
  description: z.string().max(2000).nullable(),
  fulfilmentType: z.enum(['Packaged', 'ReadyToServe', 'Prepared', 'KitchenPrepared']),
  kind: z.enum(['Standard', 'Combo']),
  trackBatch: z.boolean(),
  trackExpiry: z.boolean(),
  preparationInstructions: z.string().max(2000).nullable(),
  estimatedPreparationMinutes: z.number().int().min(1).max(1440).nullable(),
  voiceAliases: z.array(z.object({
    languageCode: z.string().trim().regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/),
    phrase: z.string().trim().min(1).max(120),
  })).max(100).optional().default([]),
});

export const branchSchema = z.object({
  name: z.string().trim().min(1).max(160),
  code: z.string().trim().min(1).max(32),
  address: z.object({
    addressLine1: z.string().trim().min(1),
    addressLine2: z.string().nullable(),
    city: z.string().trim().min(1),
    state: z.string().trim().min(1),
    postalCode: z.string().trim().min(1),
    countryCode: z.string().length(2),
  }),
  timeZoneId: z.string().trim().min(1),
  businessHours: z.array(z.unknown()).nullable(),
});

export const diningAreaSchema = z.object({
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(120),
  description: z.string().nullable(),
  floorOrSection: z.string().nullable(),
  displayOrder: z.number().int().min(0),
});

export const diningTableSchema = z.object({
  diningAreaId: z.string().uuid(),
  tableCode: z.string().trim().min(1).max(32),
  seatingCapacity: z.number().int().min(1).max(100),
  displayOrder: z.number().int().min(0),
  qrIdentifier: z.string().nullable(),
});

export const diningAreaPriceSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().nullable(),
  currencyCode: z.string().length(3),
  amount: z.number().positive(),
  effectiveFromUtc: z.string(),
  effectiveToUtc: z.string().nullable(),
});
