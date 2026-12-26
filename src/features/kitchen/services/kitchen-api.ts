import { api } from '../../../lib/api';
import { endpoints } from '../../../lib/endpoints';

export type KitchenTicket = {
  id: string; orderId: string; orderNumber: string; productName?: string; quantity?: number; status: string;
  queuedAtUtc?: string; notes?: string; stationId?: string | null; stationName?: string | null;
  preparationInstructions?: string | null; estimatedPreparationMinutes?: number | null;
  voiceAliases?: Array<{ languageCode: string; phrase: string }>;
};
export type KitchenStation = { id: string; branchId: string; code: string; name: string; displayOrder: number; isActive: boolean; maxConcurrentTickets: number };
export type KitchenProductRoute = { productId: string; sku: string; productName: string; stationId?: string | null; stationCode?: string | null; stationName?: string | null };

export type KitchenDispatchTicket = {
  ticketId: string; orderId: string; orderLineId: string; orderNumber: string;
  productName: string; quantity: number; queuedAtUtc: string;
  estimatedPreparationMinutes?: number | null; queueAgeMinutes: number;
  priorityScore: number; isOverdue: boolean; isManuallyPrioritized: boolean;
};
export type KitchenStationDispatchQueue = {
  stationId: string; stationCode: string; stationName: string; displayOrder: number;
  maxConcurrentTickets: number; availableSlots: number; capacityUtilizationPercent: number;
  queuedCount: number; preparingCount: number; readyCount: number;
  queue: KitchenDispatchTicket[];
};
export type KitchenDispatchBoard = {
  branchId: string; generatedAtUtc: string; stations: KitchenStationDispatchQueue[];
  unassignedTickets: KitchenDispatchTicket[]; totalPreparing: number; totalReady: number;
};
export type KitchenRecipeSummary = {
  productId: string; sku: string; name: string; preparationInstructions?: string | null;
  estimatedPreparationMinutes?: number | null; ingredientCount: number;
};
export type KitchenWasteBatchOption = {
  batchId: string; productId: string; sku: string; productName: string; variantId?: string | null;
  batchNumber: string; unitId: string; unitCode: string; availableQuantity: number; expiresOn?: string | null;
  status: string; isExpired: boolean;
};
export type KitchenIngredientOption = { productId: string; sku: string; name: string; unitId: string; unitCode: string };
export type KitchenRecipeDraftIngredient = { productId: string; variantId?: string | null; unitId: string; quantity: number; wastePercentage: number };
export type KitchenYieldVariance = { versionId: string; expectedYieldQuantity: number; actualYieldQuantity: number; varianceQuantity: number; variancePercentage: number; reason: string; recordedAtUtc: string };
export type KitchenWasteRecord = {
  id: string; branchId: string; wasteNumber: string; category: string;
  reason: string; recordedAtUtc: string; items: Array<{ batchId: string; batchNumber: string; quantity: number }>;
};
export type KitchenRecipeVersion = {
  id: string; productId: string; versionNumber: number; status: 'draft' | 'active' | 'archived';
  yieldQuantity: number; yieldUnitId: string; notes?: string | null;
  createdAtUtc: string; activatedAtUtc?: string | null;
  ingredients: Array<{
    id: string; productId: string; variantId?: string | null; sku: string;
    name: string; unitId: string; unitCode: string; quantity: number; wastePercentage: number;
  }>;
};
export type KitchenRecipeCost = {
  productId: string; sku: string; name: string;
  ingredients: Array<{
    productId: string; sku: string; name: string; recipeQuantity: number;
    recipeUnit: string; requiredBaseQuantity: number; stockUnit: string;
    costsByCurrency: Array<{ currencyCode: string; totalCost: number; unitCostPerBaseUnit: number }>;
  }>;
  totalsByCurrency: Array<{ currencyCode: string; totalCost: number }>;
  isFullyCosted: boolean; calculatedAtUtc: string;
  activeVersionNumber?: number | null; yieldQuantity?: number | null; yieldUnitCode?: string | null;
};

export const kitchenService = {
  tickets: async (branchId: string) => (await api.get<KitchenTicket[]>(endpoints.kitchen.tickets(branchId))).data,
  dispatchBoard: async (branchId: string) => (await api.get<KitchenDispatchBoard>(endpoints.kitchen.dispatchBoard(branchId))).data,
  ingredients: async (branchId: string) => (await api.get<KitchenIngredientOption[]>(endpoints.kitchen.ingredients(branchId))).data,
  updateDispatch: async (branchId: string, ticketId: string, body: { setStation: boolean; stationId: string | null; setPriorityOverride: boolean; priorityOverride: number | null }) =>
    (await api.patch(endpoints.kitchen.dispatchTicket(branchId, ticketId), body)).data,
  recipes: async (branchId: string) => (await api.get<KitchenRecipeSummary[]>(endpoints.kitchen.recipes(branchId))).data,
  recipeCost: async (branchId: string, productId: string) => (await api.get<KitchenRecipeCost>(endpoints.kitchen.recipeCost(branchId, productId))).data,
  recipeVersions: async (branchId: string, productId: string) => (await api.get<KitchenRecipeVersion[]>(endpoints.kitchen.recipeVersions(branchId, productId))).data,
  createRecipeVersion: async (branchId: string, productId: string, body: { yieldQuantity: number; notes?: string | null }) =>
    (await api.post<KitchenRecipeVersion>(endpoints.kitchen.recipeVersions(branchId, productId), body)).data,
  activateRecipeVersion: async (branchId: string, productId: string, versionId: string) =>
    (await api.post<KitchenRecipeVersion>(endpoints.kitchen.activateRecipeVersion(branchId, productId, versionId))).data,
  updateRecipeDraft: async (branchId: string, productId: string, versionId: string, body: { yieldQuantity: number; yieldUnitId: string; notes?: string | null; ingredients: KitchenRecipeDraftIngredient[] }) =>
    (await api.put<KitchenRecipeVersion>(endpoints.kitchen.recipeVersion(branchId, productId, versionId), body)).data,
  recipeGovernance: async (branchId: string, productId: string, versionId: string) =>
    (await api.get<{ versionId: string; approvalStatus: 'notSubmitted' | 'pendingApproval' | 'approved'; effectiveFromUtc?: string | null; effectiveToUtc?: string | null; updatedAtUtc: string }>(endpoints.kitchen.recipeGovernance(branchId, productId, versionId))).data,
  submitRecipeVersion: async (branchId: string, productId: string, versionId: string) =>
    (await api.post(endpoints.kitchen.submitRecipeVersion(branchId, productId, versionId))).data,
  approveRecipeVersion: async (branchId: string, productId: string, versionId: string, body: { effectiveFromUtc: string; effectiveToUtc?: string | null; comment?: string | null }) =>
    (await api.post(endpoints.kitchen.approveRecipeVersion(branchId, productId, versionId), body)).data,
  yieldVariances: async (branchId: string, productId: string, versionId: string) =>
    (await api.get<KitchenYieldVariance[]>(endpoints.kitchen.yieldVariances(branchId, productId, versionId))).data,
  recordYieldVariance: async (branchId: string, productId: string, versionId: string, body: { actualYieldQuantity: number; reason: string }) =>
    (await api.post(endpoints.kitchen.yieldVariance(branchId, productId, versionId), body)).data,
  wasteCategories: async (branchId: string) => (await api.get<string[]>(endpoints.kitchen.wasteCategories(branchId))).data,
  wasteBatches: async (branchId: string) => (await api.get<KitchenWasteBatchOption[]>(endpoints.kitchen.wasteBatches(branchId))).data,
  createWasteRecord: async (branchId: string, body: {
    idempotencyKey: string; category: string; reason: string;
    items: Array<{ batchId: string; quantity: number }>;
  }) => (await api.post<KitchenWasteRecord>(endpoints.kitchen.waste(branchId), body)).data,
  setStatus: async (branchId: string, ticketId: string, status: string) => (await api.patch(endpoints.kitchen.status(branchId, ticketId), { status })).data,
  stations: async (branchId: string) => (await api.get<KitchenStation[]>(endpoints.kitchen.stations(branchId))).data,
  createStation: async (branchId: string, body: { code: string; name: string; displayOrder: number; maxConcurrentTickets: number }) =>
    (await api.post<KitchenStation>(endpoints.kitchen.stations(branchId), body)).data,
  updateStation: async (branchId: string, stationId: string, body: { code: string; name: string; displayOrder: number; maxConcurrentTickets: number }) =>
    (await api.put<KitchenStation>(endpoints.kitchen.stations(branchId) + '/' + stationId, body)).data,
  setStationActive: async (branchId: string, stationId: string, isActive: boolean) =>
    (await api.patch<KitchenStation>(endpoints.kitchen.stations(branchId) + '/' + stationId + '/status', { isActive })).data,
  productRoutes: async (branchId: string) => (await api.get<KitchenProductRoute[]>(endpoints.kitchen.productRoutes(branchId))).data,
  setProductStation: async (branchId: string, productId: string, stationId: string) =>
    (await api.put<KitchenProductRoute>(endpoints.kitchen.productStation(branchId, productId), { stationId })).data,
  removeProductStation: async (branchId: string, productId: string) =>
    (await api.delete(endpoints.kitchen.productStation(branchId, productId))).data,
};
