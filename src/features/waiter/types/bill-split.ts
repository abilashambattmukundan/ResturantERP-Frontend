export type BillSplitStatus = 'draft' | 'finalized' | 'settled';

export type BillSplitAllocation = {
  id: string;
  orderLineId: string;
  quantity: number;
  subtotal: number;
  tax: number;
  total: number;
};

export type BillSplitParticipant = {
  id: string;
  displayName: string;
  seatLabel: string | null;
  subtotal: number;
  tax: number;
  total: number;
  paid: number;
  due: number;
  allocations: BillSplitAllocation[];
};

export type BillSplit = {
  id: string;
  orderId: string;
  branchId: string;
  status: BillSplitStatus;
  currencyCode: string;
  total: number;
  createdAtUtc: string;
  finalizedAtUtc: string | null;
  settledAtUtc: string | null;
  participants: BillSplitParticipant[];
};

export type CreateBillSplitRequest = {
  participants: { displayName: string; seatLabel: string | null }[];
};

export type BillSplitAllocationRequest = {
  participantId: string;
  orderLineId: string;
  quantity: number;
};

export type BillSplitPaymentRequest = {
  method: 'Cash' | 'Card' | 'Upi';
  idempotencyKey: string;
  amount?: number;
};

export type GuestReceipt = {
  billSplitId: string;
  orderId: string;
  orderNumber: string;
  currencyCode: string;
  participantId: string;
  guestName: string;
  seatLabel: string | null;
  subtotal: number;
  tax: number;
  total: number;
  paid: number;
  due: number;
  paymentStatus: 'paid' | 'partially_paid';
  lines: {
    id: string;
    sku: string;
    productName: string;
    quantity: number;
    subtotal: number;
    tax: number;
    total: number;
  }[];
  printNumber: number;
  isReprint: boolean;
  printedAtUtc: string;
};
