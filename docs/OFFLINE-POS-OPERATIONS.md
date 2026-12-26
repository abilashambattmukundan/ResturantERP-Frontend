# Offline POS operations

## Scope and safety boundary

The offline queue is available only in the POS application after a RestaurantERP staff session and branch authorization have been established while connected. It is not an anonymous offline checkout mode and does not create an offline staff identity.

A queued order is a local draft. It is not a server order, is not visible to Kitchen, does not reserve stock and cannot be fulfilled until it synchronizes and is accepted by the customer API.

The client supports offline order capture and optional cash receipt recording. Card and UPI provider payments are not initiated or queued offline.

## Local storage and identity isolation

- Orders are stored in IndexedDB, with their JSON payload encrypted using AES-GCM and a non-extractable 256-bit Web Crypto key.
- The encryption key and encrypted records are scoped by organization, staff membership, branch and POS application.
- Access tokens, refresh tokens, passwords and provider credentials are never copied into the offline queue.
- Stored records use authenticated additional data binding ciphertext to the scope and local record ID.
- A per-record expiring lease prevents two open POS tabs from synchronizing the same queued order simultaneously.
- Completed records can be removed from the local queue. Unresolved records are retained for retry or operator review.

This is browser-origin local encryption, not a hardware-backed device vault. Any successful same-origin script compromise, such as an XSS defect, can operate as the signed-in user. Deploy only over HTTPS, keep dependencies and CSP/security controls current, and do not use offline POS on a public/shared kiosk or unmanaged device.

Browser storage is subject to user clearing, private-browsing restrictions, quotas and eviction. The local queue is not an off-device backup or a cross-device synchronization service.

## Synchronization lifecycle

The queue synchronizes in order when the browser reports connectivity and the POS application is open. The operator can also choose Sync now.

1. Create: send the original order request with its stable order idempotency key. The API remains authoritative for menu availability, pricing, modifiers, taxes, discounts, branch access and order totals.
2. Confirm: retrieve the server order and confirm it, which is the point where normal server-side kitchen tickets and downstream workflows are created.
3. Cash, when captured offline: submit the amount received using the original register ID and a stable payment idempotency key. The API validates the register, open cashier session, order balance and branch role. The original key makes an ambiguous retry return the original payment rather than capture it twice.
4. Complete: retain the synchronized result until the operator removes the completed local record.

If connectivity is lost after a server commit but before the response reaches the browser, the same idempotency key is reused. Do not change an order or payment idempotency key when retrying the same local transaction.

## Conflict handling

- Transient connection/server errors leave the item queued for retry.
- Permanent API conflicts, invalid branch/register/session state, cancelled orders or rejected payments move the item to Needs review.
- The POS does not silently change quantities, prices, cash amounts or registers to resolve a conflict.
- Cash received above the server's verified outstanding amount is rejected by the server and requires operator reconciliation.
- If the original register is no longer active or its cashier session has closed, do not post cash against another register automatically. Reconcile the physical cash and use the normal supervised payment workflow.
- Orders saved locally are never described as paid, confirmed or sent to Kitchen until the API confirms those stages.

The browser does not run a Background Sync worker. Automatic synchronization requires the POS application to be open when connectivity returns; otherwise the operator must reopen POS and sign in to resume.

## Staging acceptance checklist

- [ ] Establish a staff session, select a permitted branch and open a POS register/cashier session while connected.
- [ ] Load the menu and table data, disconnect the network, and save a draft order.
- [ ] Confirm that local records are encrypted and that tokens/passwords are absent from the stored payload.
- [ ] Confirm that the draft is not visible as a server order and no Kitchen ticket exists before synchronization.
- [ ] Restore connectivity; verify one server order is created, confirmed and routed once.
- [ ] Simulate a create response lost after the server commits; verify retry reuses the original order key and creates no duplicate.
- [ ] Capture cash while offline; verify the original register is used and the captured payment appears once after sync.
- [ ] Simulate a payment response lost after server commit; verify replay of the same payment key returns the original captured payment.
- [ ] Verify card/UPI controls cannot initiate provider payments while offline.
- [ ] Close/deactivate the original register before sync; verify the queued cash item requires review and is not silently assigned elsewhere.
- [ ] Change the outstanding balance or cancel the order before sync; verify the server rejects the conflicting payment/order and the queue preserves the reason.
- [ ] Switch staff account and branch on the same workstation; verify the prior user's queue is not shown in the new scope.
- [ ] Verify manual retry, completed-record removal, browser reload and application update behavior.


## Price-change review during synchronization

The encrypted local record retains the menu subtotal and branch currency shown when the operator captured the draft. Before confirming the server order or synchronizing any offline cash receipt, the client compares the current server subtotal/currency with the captured or previously accepted values. A difference moves the record to Needs review and stops Kitchen confirmation and cash posting. The operator must inspect the captured estimate and current server subtotal, then explicitly accept that exact server value. If the subtotal or currency changes again before confirmation, the queue pauses for another review. The backend remains authoritative for tax, final totals, catalogue availability and stock; stock is not reserved while the device is offline.
