import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { operationsShiftsService } from './operations-shifts-api';

vi.mock('../../../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));

describe('Operations shifts API', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads shifts for the selected branch', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await operationsShiftsService.list('branch-1');
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/operations/shifts', { params: { from: undefined, to: undefined } });
  });

  it('schedules a shift with UTC timestamps', async () => {
    const body = { name: 'Morning', plannedStartUtc: '2026-12-15T03:30:00.000Z', plannedEndUtc: '2026-12-15T11:30:00.000Z', openingNotes: null };
    vi.mocked(api.post).mockResolvedValue({ data: {} } as never);
    await operationsShiftsService.schedule('branch-1', body);
    expect(api.post).toHaveBeenCalledWith('/branches/branch-1/operations/shifts', body);
  });

  it('starts, completes and cancels shifts through their lifecycle routes', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: {} } as never);
    await operationsShiftsService.start('branch-1', 'shift-1');
    await operationsShiftsService.complete('branch-1', 'shift-1', 'Handover complete');
    await operationsShiftsService.cancel('branch-1', 'shift-2', 'Branch closure');
    expect(api.post).toHaveBeenNthCalledWith(1, '/branches/branch-1/operations/shifts/shift-1/start');
    expect(api.post).toHaveBeenNthCalledWith(2, '/branches/branch-1/operations/shifts/shift-1/complete', { closingNotes: 'Handover complete' });
    expect(api.post).toHaveBeenNthCalledWith(3, '/branches/branch-1/operations/shifts/shift-2/cancel', { reason: 'Branch closure' });
  });

  it('loads the branch pulse for a business date', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: {} } as never);
    await operationsShiftsService.pulse('branch-1', '2026-12-15');
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/operations/pulse', { params: { businessDate: '2026-12-15' } });
  });
});
