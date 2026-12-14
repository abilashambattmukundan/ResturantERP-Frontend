import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { kitchenService } from './kitchen-api';

vi.mock('../../../lib/api', () => ({ api: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

describe('kitchen API service', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads tickets scoped to the selected branch', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await kitchenService.tickets('branch-1');
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/kitchen/tickets');
  });

  it('sends ticket status transitions to the branch-scoped endpoint', async () => {
    vi.mocked(api.patch).mockResolvedValue({ data: { id: 'ticket-1', status: 'Preparing' } } as never);
    await kitchenService.setStatus('branch-1', 'ticket-1', 'Preparing');
    expect(api.patch).toHaveBeenCalledWith('/branches/branch-1/kitchen/tickets/ticket-1/status', { status: 'Preparing' });
  });

  it('loads stations and product routes for the selected branch', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await kitchenService.stations('branch-1');
    await kitchenService.productRoutes('branch-1');
    expect(api.get).toHaveBeenNthCalledWith(1, '/branches/branch-1/kitchen/stations');
    expect(api.get).toHaveBeenNthCalledWith(2, '/branches/branch-1/kitchen/product-routes');
  });

  it('loads the branch dispatch board and recipe costing contracts', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: {} } as never);
    await kitchenService.dispatchBoard('branch-1');
    await kitchenService.recipes('branch-1');
    await kitchenService.recipeCost('branch-1', 'recipe-1');
    await kitchenService.recipeVersions('branch-1', 'recipe-1');
    expect(api.get).toHaveBeenNthCalledWith(1, '/branches/branch-1/kitchen/dispatch-board');
    expect(api.get).toHaveBeenNthCalledWith(2, '/branches/branch-1/kitchen/recipes');
    expect(api.get).toHaveBeenNthCalledWith(3, '/branches/branch-1/kitchen/recipes/recipe-1/cost');
    expect(api.get).toHaveBeenNthCalledWith(4, '/branches/branch-1/kitchen/recipes/recipe-1/versions');
  });

  it('creates and activates an immutable recipe version', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'version-1', status: 'draft' } } as never);
    await kitchenService.createRecipeVersion('branch-1', 'recipe-1', { yieldQuantity: 1, notes: 'v1' });
    await kitchenService.submitRecipeVersion('branch-1', 'recipe-1', 'version-1');
    await kitchenService.approveRecipeVersion('branch-1', 'recipe-1', 'version-1', {
      effectiveFromUtc: '2026-12-15T00:00:00Z', effectiveToUtc: null, comment: 'Approved',
    });
    await kitchenService.activateRecipeVersion('branch-1', 'recipe-1', 'version-1');
    expect(api.post).toHaveBeenNthCalledWith(1, '/branches/branch-1/kitchen/recipes/recipe-1/versions', { yieldQuantity: 1, notes: 'v1' });
    expect(api.post).toHaveBeenNthCalledWith(2, '/branches/branch-1/kitchen/recipes/recipe-1/versions/version-1/submit');
    expect(api.post).toHaveBeenNthCalledWith(3, '/branches/branch-1/kitchen/recipes/recipe-1/versions/version-1/approve', {
      effectiveFromUtc: '2026-12-15T00:00:00Z', effectiveToUtc: null, comment: 'Approved',
    });
    expect(api.post).toHaveBeenNthCalledWith(4, '/branches/branch-1/kitchen/recipes/recipe-1/versions/version-1/activate');
  });

  it('loads available waste batches and posts an idempotent waste record', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    vi.mocked(api.post).mockResolvedValue({ data: { wasteNumber: 'WS-1' } } as never);
    await kitchenService.wasteCategories('branch-1');
    await kitchenService.wasteBatches('branch-1');
    await kitchenService.createWasteRecord('branch-1', {
      idempotencyKey: 'waste-key-1', category: 'Preparation', reason: 'Trim loss',
      items: [{ batchId: 'batch-1', quantity: 1 }],
    });
    expect(api.get).toHaveBeenNthCalledWith(1, '/branches/branch-1/kitchen/waste/categories');
    expect(api.get).toHaveBeenNthCalledWith(2, '/branches/branch-1/kitchen/waste/batches');
    expect(api.post).toHaveBeenCalledWith('/branches/branch-1/kitchen/waste', {
      idempotencyKey: 'waste-key-1', category: 'Preparation', reason: 'Trim loss',
      items: [{ batchId: 'batch-1', quantity: 1 }],
    });
  });

  it('creates a station and assigns a product to it', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'station-1' } } as never);
    vi.mocked(api.put).mockResolvedValue({ data: { productId: 'product-1', stationId: 'station-1' } } as never);
    await kitchenService.createStation('branch-1', { code: 'GRILL', name: 'Grill', displayOrder: 1, maxConcurrentTickets: 4 });
    await kitchenService.setProductStation('branch-1', 'product-1', 'station-1');
    expect(api.post).toHaveBeenCalledWith('/branches/branch-1/kitchen/stations', { code: 'GRILL', name: 'Grill', displayOrder: 1, maxConcurrentTickets: 4 });
    expect(api.put).toHaveBeenCalledWith('/branches/branch-1/kitchen/products/product-1/station', { stationId: 'station-1' });
  });

  it('removes a product station route', async () => {
    vi.mocked(api.delete).mockResolvedValue({ data: undefined } as never);
    await kitchenService.removeProductStation('branch-1', 'product-1');
    expect(api.delete).toHaveBeenCalledWith('/branches/branch-1/kitchen/products/product-1/station');
  });
});

  it('supports ingredient editing, recipe approval, yield variance and dispatch overrides', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    vi.mocked(api.put).mockResolvedValue({ data: { id: 'version-1' } } as never);
    vi.mocked(api.patch).mockResolvedValue({ data: { ticketId: 'ticket-1' } } as never);
    vi.mocked(api.post).mockResolvedValue({ data: { versionId: 'version-1' } } as never);
    await kitchenService.ingredients('branch-1');
    await kitchenService.recipeGovernance('branch-1', 'recipe-1', 'version-1');
    await kitchenService.updateRecipeDraft('branch-1', 'recipe-1', 'version-1', {
      yieldQuantity: 2, yieldUnitId: 'unit-1', notes: 'Updated',
      ingredients: [{ productId: 'ingredient-1', unitId: 'unit-1', quantity: 3, wastePercentage: 2 }],
    });
    await kitchenService.submitRecipeVersion('branch-1', 'recipe-1', 'version-1');
    await kitchenService.approveRecipeVersion('branch-1', 'recipe-1', 'version-1', {
      effectiveFromUtc: '2026-12-15T00:00:00Z', effectiveToUtc: null, comment: 'Approved',
    });
    await kitchenService.recordYieldVariance('branch-1', 'recipe-1', 'version-1', {
      actualYieldQuantity: 1.8, reason: 'Evaporation loss',
    });
    await kitchenService.yieldVariances('branch-1', 'recipe-1', 'version-1');
    await kitchenService.updateDispatch('branch-1', 'ticket-1', {
      setStation: true, stationId: 'station-1', setPriorityOverride: true, priorityOverride: 9,
    });
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/kitchen/ingredients');
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/kitchen/recipes/recipe-1/versions/version-1/governance');
    expect(api.put).toHaveBeenCalledWith('/branches/branch-1/kitchen/recipes/recipe-1/versions/version-1', expect.objectContaining({ yieldQuantity: 2 }));
    expect(api.post).toHaveBeenCalledWith('/branches/branch-1/kitchen/recipes/recipe-1/versions/version-1/submit');
    expect(api.post).toHaveBeenCalledWith('/branches/branch-1/kitchen/recipes/recipe-1/versions/version-1/approve', expect.objectContaining({ effectiveFromUtc: '2026-12-15T00:00:00Z' }));
    expect(api.post).toHaveBeenCalledWith('/branches/branch-1/kitchen/recipes/recipe-1/versions/version-1/yield-variance', { actualYieldQuantity: 1.8, reason: 'Evaporation loss' });
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/kitchen/recipes/recipe-1/versions/version-1/yield-variance');
    expect(api.patch).toHaveBeenCalledWith('/branches/branch-1/kitchen/tickets/ticket-1/dispatch', {
      setStation: true, stationId: 'station-1', setPriorityOverride: true, priorityOverride: 9,
    });
  });
