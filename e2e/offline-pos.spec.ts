import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

type OfflineScope = {
  organizationId: string;
  userId: string;
  branchId: string;
  applicationCode: 'pos';
};
type OfflinePayload = {
  orderRequest: {
    idempotencyKey: string;
    channel: 'DineIn' | 'Takeaway' | 'Delivery';
    customerName: string | null;
    customerPhone: string | null;
    tableLabel: string | null;
    diningTableId: string | null;
    items: Array<{ productId: string; variantId: string | null; quantity: number; modifierOptionIds: string[] }>;
  };
  cashAmountReceived: number;
  registerId: string | null;
  paymentIdempotencyKey: string;
  estimatedSubtotal: number;
  estimatedCurrencyCode: string;
  stage: 'queued';
  orderId: null;
  orderNumber: null;
  lastError: null;
};
type OfflineStoredPayload = Omit<OfflinePayload, 'stage' | 'orderId' | 'orderNumber' | 'lastError'> & {
  stage: 'queued' | 'created' | 'confirmed' | 'completed';
  orderId: string | null;
  orderNumber: string | null;
  lastError: string | null;
};
type OfflineRecord = {
  id: string;
  scopeKey: string;
  status: 'queued' | 'syncing' | 'needs-attention' | 'completed';
  payload: OfflineStoredPayload;
};
type BrowserHarness = {
  ready: boolean;
  enqueue(scope: OfflineScope, payload: OfflinePayload): Promise<OfflineRecord>;
  list(scope: OfflineScope): Promise<OfflineRecord[]>;
  claimNext(scope: OfflineScope, owner: string, leaseMs?: number): Promise<OfflineRecord | null>;
  synchronize(scope: OfflineScope, record: OfflineRecord, owner: string): Promise<{
    record: OfflineRecord;
    status: 'completed' | 'needs-attention' | 'queued';
    message: string;
  }>;
  rawRecord(recordId: string, scopeKey: string): Promise<{
    scopeKey: string;
    status: string;
    ivLength: number;
    ciphertextText: string;
    keyExtractable: boolean | null;
  } | null>;
};
declare global {
  interface Window {
    offlinePosAcceptance?: BrowserHarness;
  }
}

type FakeOrder = {
  id: string;
  orderNumber: string;
  status: string;
  subtotal: number;
  grandTotal: number;
  currencyCode: string;
  payments: Array<{ id: string; amount: number; status: string }>;
};
type FakePayment = { id: string; amount: number; status: string };
type FakeApiState = {
  ordersByKey: Map<string, FakeOrder>;
  ordersById: Map<string, FakeOrder>;
  paymentsByKey: Map<string, FakePayment>;
  createRequests: string[];
  cashRequests: string[];
  dropCreateResponses: number;
  dropCashResponses: number;
};

function scope(): OfflineScope {
  return {
    organizationId: 'org-' + randomUUID(),
    userId: 'staff-' + randomUUID(),
    branchId: 'branch-' + randomUUID(),
    applicationCode: 'pos',
  };
}

function payload(cashAmountReceived = 0): OfflinePayload {
  return {
    orderRequest: {
      idempotencyKey: 'order-' + randomUUID(),
      channel: 'Takeaway',
      customerName: null,
      customerPhone: null,
      tableLabel: null,
      diningTableId: null,
      items: [{ productId: 'product-' + randomUUID(), variantId: null, quantity: 1, modifierOptionIds: [] }],
    },
    cashAmountReceived,
    registerId: cashAmountReceived > 0 ? 'register-original' : null,
    paymentIdempotencyKey: 'payment-' + randomUUID(),
    estimatedSubtotal: 100,
    estimatedCurrencyCode: 'INR',
    stage: 'queued',
    orderId: null,
    orderNumber: null,
    lastError: null,
  };
}

function fakeApiState(overrides: Partial<Pick<FakeApiState, 'dropCreateResponses' | 'dropCashResponses'>> = {}): FakeApiState {
  return {
    ordersByKey: new Map(),
    ordersById: new Map(),
    paymentsByKey: new Map(),
    createRequests: [],
    cashRequests: [],
    dropCreateResponses: overrides.dropCreateResponses ?? 0,
    dropCashResponses: overrides.dropCashResponses ?? 0,
  };
}

async function routeAcceptanceApi(context: BrowserContext, state: FakeApiState): Promise<void> {
  await context.route('**/__acceptance/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const root = '/__acceptance/orders';

    if (url.pathname === root && method === 'POST') {
      const body = request.postDataJSON() as { request: { idempotencyKey: string } };
      const key = body.request.idempotencyKey;
      state.createRequests.push(key);
      let order = state.ordersByKey.get(key);
      if (!order) {
        order = {
          id: 'server-' + randomUUID(),
          orderNumber: 'OFF-' + String(state.ordersByKey.size + 1).padStart(4, '0'),
          status: 'Placed',
          subtotal: 100,
          grandTotal: 100,
          currencyCode: 'INR',
          payments: [],
        };
        state.ordersByKey.set(key, order);
        state.ordersById.set(order.id, order);
      }
      if (state.dropCreateResponses > 0) {
        state.dropCreateResponses -= 1;
        await route.abort('failed');
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(order) });
      return;
    }

    const match = url.pathname.match(/^\/__acceptance\/orders\/([^/]+)(?:\/(confirm|cash))?$/);
    if (!match) {
      await route.fulfill({ status: 404, json: { message: 'Unknown acceptance endpoint.' } });
      return;
    }
    const order = state.ordersById.get(decodeURIComponent(match[1]));
    if (!order) {
      await route.fulfill({ status: 404, json: { message: 'Order not found.' } });
      return;
    }

    if (!match[2] && method === 'GET') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(order) });
      return;
    }

    if (match[2] === 'confirm' && method === 'POST') {
      order.status = 'Confirmed';
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(order) });
      return;
    }

    if (match[2] === 'cash' && method === 'POST') {
      const body = request.postDataJSON() as { idempotencyKey: string; amount: number };
      state.cashRequests.push(body.idempotencyKey);
      let payment = state.paymentsByKey.get(body.idempotencyKey);
      if (!payment) {
        payment = { id: 'payment-' + randomUUID(), amount: body.amount, status: 'Captured' };
        state.paymentsByKey.set(body.idempotencyKey, payment);
        order.payments.push(payment);
      }
      if (state.dropCashResponses > 0) {
        state.dropCashResponses -= 1;
        await route.abort('failed');
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payment) });
      return;
    }

    await route.fulfill({ status: 405, json: { message: 'Unsupported acceptance request.' } });
  });
}

async function openHarness(page: Page): Promise<void> {
  await page.goto('/e2e/offline-pos-browser-harness.html');
  await page.waitForFunction(() => window.offlinePosAcceptance?.ready === true);
}

async function enqueue(page: Page, selectedScope: OfflineScope, selectedPayload = payload()): Promise<OfflineRecord> {
  return page.evaluate(
    input => window.offlinePosAcceptance!.enqueue(input.scope, input.payload),
    { scope: selectedScope, payload: selectedPayload },
  );
}

async function claimAndSynchronize(
  page: Page,
  selectedScope: OfflineScope,
  owner: string,
): Promise<{ record: OfflineRecord; status: 'completed' | 'needs-attention' | 'queued'; message: string }> {
  const claimed = await page.evaluate(
    input => window.offlinePosAcceptance!.claimNext(input.scope, input.owner),
    { scope: selectedScope, owner },
  );
  if (!claimed) throw new Error('No offline POS record was claimable.');
  return page.evaluate(
    input => window.offlinePosAcceptance!.synchronize(input.scope, input.record, input.owner),
    { scope: selectedScope, record: claimed, owner },
  );
}

test('encrypted draft survives a browser-process restart and an ambiguous order-create response is idempotent', async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'restaurant-erp-pos-'));
  const selectedScope = scope();
  const selectedPayload = payload();
  const server = fakeApiState({ dropCreateResponses: 1 });
  let context: BrowserContext | undefined;

  try {
    context = await chromium.launchPersistentContext(userDataDir, { headless: true });
    const firstPage = await context.newPage();
    await openHarness(firstPage);
    await context.setOffline(true);
    expect(await firstPage.evaluate(() => navigator.onLine)).toBe(false);
    const localRecord = await enqueue(firstPage, selectedScope, selectedPayload);
    expect(localRecord.status).toBe('queued');
    expect(server.createRequests).toHaveLength(0);
    await context.close();
    context = undefined;

    context = await chromium.launchPersistentContext(userDataDir, { headless: true });
    await routeAcceptanceApi(context, server);
    const restartedPage = await context.newPage();
    await openHarness(restartedPage);
    const recovered = await restartedPage.evaluate(
      selected => window.offlinePosAcceptance!.list(selected),
      selectedScope,
    );
    expect(recovered).toHaveLength(1);
    expect(recovered[0].id).toBe(localRecord.id);
    expect(recovered[0].payload.orderRequest.idempotencyKey).toBe(selectedPayload.orderRequest.idempotencyKey);

    const firstAttempt = await claimAndSynchronize(restartedPage, selectedScope, 'sync-tab-1');
    expect(firstAttempt.status).toBe('queued');
    await restartedPage.reload();
    await restartedPage.waitForFunction(() => window.offlinePosAcceptance?.ready === true);
    const retryAttempt = await claimAndSynchronize(restartedPage, selectedScope, 'sync-tab-2');
    expect(retryAttempt.status).toBe('completed');
    expect(server.createRequests).toEqual([
      selectedPayload.orderRequest.idempotencyKey,
      selectedPayload.orderRequest.idempotencyKey,
    ]);
    expect(server.ordersByKey.size).toBe(1);
  } finally {
    await context?.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('cash response loss after server capture reuses the same payment key after reload', async ({ context, page }) => {
  const server = fakeApiState({ dropCashResponses: 1 });
  await routeAcceptanceApi(context, server);
  await openHarness(page);
  const selectedScope = scope();
  const selectedPayload = payload(100);
  await enqueue(page, selectedScope, selectedPayload);

  const firstAttempt = await claimAndSynchronize(page, selectedScope, 'cash-sync-1');
  expect(firstAttempt.status).toBe('queued');
  await page.reload();
  await page.waitForFunction(() => window.offlinePosAcceptance?.ready === true);
  const retryAttempt = await claimAndSynchronize(page, selectedScope, 'cash-sync-2');
  expect(retryAttempt.status).toBe('completed');
  expect(server.paymentsByKey.size).toBe(1);
  expect(server.cashRequests).toEqual([
    selectedPayload.paymentIdempotencyKey,
    selectedPayload.paymentIdempotencyKey,
  ]);
});

test('two simultaneous POS tabs cannot claim the same offline order', async ({ context, page }) => {
  await openHarness(page);
  const secondTab = await context.newPage();
  await openHarness(secondTab);
  const selectedScope = scope();
  const localRecord = await enqueue(page, selectedScope, payload());

  const [firstClaim, secondClaim] = await Promise.all([
    page.evaluate(input => window.offlinePosAcceptance!.claimNext(input.scope, input.owner), { scope: selectedScope, owner: 'pos-tab-a' }),
    secondTab.evaluate(input => window.offlinePosAcceptance!.claimNext(input.scope, input.owner), { scope: selectedScope, owner: 'pos-tab-b' }),
  ]);
  expect([firstClaim, secondClaim].filter(Boolean)).toHaveLength(1);
  const claimed = firstClaim ?? secondClaim;
  expect(claimed?.id).toBe(localRecord.id);
});

test('two isolated POS browser profiles converge on one order and one payment for the same idempotency keys', async ({ browser }) => {
  const firstDevice = await browser.newContext();
  const secondDevice = await browser.newContext();
  const server = fakeApiState();
  try {
    await routeAcceptanceApi(firstDevice, server);
    await routeAcceptanceApi(secondDevice, server);
    const firstPage = await firstDevice.newPage();
    const secondPage = await secondDevice.newPage();
    await Promise.all([openHarness(firstPage), openHarness(secondPage)]);

    await Promise.all([firstDevice.setOffline(true), secondDevice.setOffline(true)]);
    const selectedScope = scope();
    const sharedIntent = payload(100);
    const [firstDraft, secondDraft] = await Promise.all([
      enqueue(firstPage, selectedScope, sharedIntent),
      enqueue(secondPage, selectedScope, sharedIntent),
    ]);
    expect(firstDraft.id).not.toBe(secondDraft.id);
    expect(server.createRequests).toHaveLength(0);
    expect(server.cashRequests).toHaveLength(0);

    await Promise.all([firstDevice.setOffline(false), secondDevice.setOffline(false)]);
    const [firstResult, secondResult] = await Promise.all([
      claimAndSynchronize(firstPage, selectedScope, 'physical-pos-profile-a'),
      claimAndSynchronize(secondPage, selectedScope, 'physical-pos-profile-b'),
    ]);

    expect(firstResult.status).toBe('completed');
    expect(secondResult.status).toBe('completed');
    expect(server.createRequests).toEqual([
      sharedIntent.orderRequest.idempotencyKey,
      sharedIntent.orderRequest.idempotencyKey,
    ]);
    expect(server.ordersByKey.size).toBe(1);
    expect(server.cashRequests).toEqual([
      sharedIntent.paymentIdempotencyKey,
      sharedIntent.paymentIdempotencyKey,
    ]);
    expect(server.paymentsByKey.size).toBe(1);
  } finally {
    await Promise.all([firstDevice.close(), secondDevice.close()]);
  }
});

test('expired lease can be recovered by a new tab after the original tab closes', async ({ context, page }) => {
  await openHarness(page);
  const selectedScope = scope();
  const localRecord = await enqueue(page, selectedScope, payload());
  const abandoned = await page.evaluate(
    input => window.offlinePosAcceptance!.claimNext(input.scope, input.owner, 30),
    { scope: selectedScope, owner: 'crashed-tab' },
  );
  expect(abandoned?.id).toBe(localRecord.id);
  await page.close();
  await new Promise(resolve => setTimeout(resolve, 60));

  const restartedPage = await context.newPage();
  await openHarness(restartedPage);
  const recovered = await restartedPage.evaluate(
    input => window.offlinePosAcceptance!.claimNext(input.scope, input.owner, 30_000),
    { scope: selectedScope, owner: 'restarted-tab' },
  );
  expect(recovered?.id).toBe(localRecord.id);
  expect(recovered?.payload.orderRequest.idempotencyKey).toBe(localRecord.payload.orderRequest.idempotencyKey);
});

test('IndexedDB stores authenticated ciphertext and keeps records isolated by organization, staff and branch', async ({ page }) => {
  await openHarness(page);
  const ownerScope = scope();
  const localPayload = payload();
  localPayload.orderRequest.customerName = 'Private Offline Guest';
  const localRecord = await enqueue(page, ownerScope, localPayload);

  const otherUserScope = { ...ownerScope, userId: 'different-staff' };
  const otherBranchScope = { ...ownerScope, branchId: 'different-branch' };
  const otherOrganizationScope = { ...ownerScope, organizationId: 'different-organization' };
  const [userRows, branchRows, organizationRows] = await Promise.all([
    page.evaluate(selected => window.offlinePosAcceptance!.list(selected), otherUserScope),
    page.evaluate(selected => window.offlinePosAcceptance!.list(selected), otherBranchScope),
    page.evaluate(selected => window.offlinePosAcceptance!.list(selected), otherOrganizationScope),
  ]);
  expect(userRows).toHaveLength(0);
  expect(branchRows).toHaveLength(0);
  expect(organizationRows).toHaveLength(0);

  const raw = await page.evaluate(
    input => window.offlinePosAcceptance!.rawRecord(input.id, input.scopeKey),
    { id: localRecord.id, scopeKey: localRecord.scopeKey },
  );
  expect(raw?.ivLength).toBe(12);
  expect(raw?.keyExtractable).toBe(false);
  expect(raw?.ciphertextText).not.toContain('Private Offline Guest');
  expect(raw?.ciphertextText).not.toContain(localPayload.orderRequest.items[0].productId);
});
