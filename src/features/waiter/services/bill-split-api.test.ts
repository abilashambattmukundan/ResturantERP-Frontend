import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { billSplitApi } from './bill-split-api';

vi.mock('../../../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

describe('waiter bill split API', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates a split under the selected branch and order', async () => {
    const body = { participants: [{ displayName: 'Guest one', seatLabel: 'A1' }] };
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'split-1' } } as never);
    await billSplitApi.create('branch-1', 'order-1', body);
    expect(api.post).toHaveBeenCalledWith('/branches/branch-1/orders/order-1/bill-split', body);
  });

  it('sends only participant, line and quantity for allocations', async () => {
    const allocations = [{ participantId: 'guest-1', orderLineId: 'line-1', quantity: 1 }];
    vi.mocked(api.put).mockResolvedValue({ data: { status: 'Draft' } } as never);
    await billSplitApi.allocate('branch-1', 'order-1', allocations);
    expect(api.put).toHaveBeenCalledWith(
      '/branches/branch-1/orders/order-1/bill-split/allocations',
      { allocations },
    );
  });

  it('reopens an unpaid finalized split for safe reallocation', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { status: 'draft' } } as never);
    await billSplitApi.reopen('branch-1', 'order-1');
    expect(api.post).toHaveBeenCalledWith(
      '/branches/branch-1/orders/order-1/bill-split/reopen',
    );
  });

  it('records a separate audited receipt for one guest', async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { participantId: 'guest-1', printNumber: 1, guestName: 'Guest one' },
    } as never);
    await billSplitApi.printGuestReceipt('branch-1', 'order-1', 'guest-1');
    expect(api.post).toHaveBeenCalledWith(
      '/branches/branch-1/orders/order-1/bill-split/participants/guest-1/receipt/print',
    );
  });

  it('starts a participant payment with its own idempotency key', async () => {
    const body = { method: 'Cash' as const, idempotencyKey: 'payment-key-1', amount: 25 };
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'payment-1' } } as never);
    await billSplitApi.payParticipant('branch-1', 'order-1', 'guest-1', body);
    expect(api.post).toHaveBeenCalledWith(
      '/branches/branch-1/orders/order-1/bill-split/participants/guest-1/payments',
      body,
    );
  });
});
