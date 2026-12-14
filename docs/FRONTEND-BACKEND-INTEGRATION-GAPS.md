# Frontend ↔ Backend integration audit

**Audit status:** source-contract audit, not a staging or production end-to-end test.
**Frontend baseline:** `feat/frontend-foundation` at `9bb1bae6000ad9a506dcd219de8bf72c9aeb8dea`.
**Backend integration target:** PR #42 head `0a1096164d1a6eca9afbd4e805d8a3eb9d431448`, based on `phase13/backend-public-ordering-token-display`. PR #42 is a draft and is not released on backend `main`.

## Corrected integration behavior

The frontend now reads commercial app access from `GET /api/v1/me/applications` and resolves branch choices from `GET /api/v1/applications/{applicationCode}/branches`. This is required because the legacy `GET /api/v1/branches/` route calls `BranchService.EnsureManagementAccessAsync` and therefore is Management-licensed. Using it as the branch selector for POS, Waiter, Kitchen, Token Display, Online Ordering, Operations or HRMS incorrectly couples those independently licensed applications to Management.

The frontend keeps `GET /api/v1/organizations/current/license` as a separate signed installation/deployment-license read. That installation license is not a substitute for the commercial application subscription lifecycle.

## Target contracts introduced by backend PR #42

- `GET /api/v1/me/applications`: subscription status, effective state, features and branch access summary.
- `GET /api/v1/applications/{applicationCode}/branches`: active branches with app-specific role and features.
- `GET /api/v1/branches/{branchId}/operations/menu?channel=...`: app/client/role/feature-checked POS and Waiter menu.
- `GET /api/v1/public/branches/{branchId}/menu`: anonymous, licensed guest menu.
- `GET /api/v1/public/branches/{branchId}/orders/{orderId}/status`: guest-token-protected status.
- `GET /api/v1/branches/{branchId}/token-display/active-orders`: Token Display client, role and feature protected queue.

These are target contracts only until PR #42 merges and is deployed. Frontend release must remain blocked until the backend API version containing these routes is available.

## Newly integrated frontend workflows

- Waiter Floor now reads areas and tables from the Waiter-bound `/api/v1/branches/{branchId}/waiter/floor` endpoint instead of calling Management-only dining configuration endpoints. Backend branch claims now include active app-specific branch role grants.

- Management user administration now lists, assigns and revokes app-specific branch roles through the backend PR #42 role-assignment contract.
- Management application licensing now lists server-priced bundles, creates idempotent Razorpay checkouts, polls server checkout state, manages independent app subscriptions, configures per-branch feature entitlements and displays the access audit. Browser success callbacks never activate subscriptions; backend webhook verification and provisioning remain authoritative.

These frontend integrations remain gated on backend PR #42 being merged and deployed.

## Still incomplete / release-blocking

- POS cashier sessions, cash float, paid-in/paid-out, cash variance, receipts/reprint and discount approval.
- Waiter table transfer, merge, split bill and assigned-table workload.
- Kitchen station routing/configuration and recipe/instructions presentation.
- Secure unattended kiosk enrollment/configuration UX and device last-seen/health telemetry. Backend device provisioning, inventory, rotation, revocation and rate-limited public feed are implemented in draft PR #44. The frontend now includes a BranchManager device-management panel with add/list/rotate/revoke and one-time credential display/copy. Kiosk-side secure credential installation and physical device acceptance remain outstanding.
- Operations analytics, operational pulse aggregate and shift operations beyond currently mapped inventory, procurement and finance APIs.
- Subscription recurring mandate/autodebit, refunds/credit notes, dunning, automated renewal and proration.
- A separate billing/control-plane portal for organizations without an active Management subscription, so a Management-free customer can purchase/renew apps and a customer cannot lose subscription administration when Management expires. The frontend prevents cancelling Management from inside its own control plane. PR #42 explicitly limits checkout to one-time payment/manual renewal.
- Production rollout evidence for eight unique Entra client registrations, redirect URIs, CORS, per-app configuration, secret manager and dedicated-installation sync.

## Required paired release gates

1. Merge backend PR #42 only after its draft scope, review, migration safety, Release build, unit tests, PostgreSQL integration tests, Docker build and migration bundle all pass.
2. Deploy the backend version and verify the routes above against PostgreSQL with real app client IDs and app/branch role combinations.
3. Merge frontend integration only after the target backend contract is available and all eight app CI jobs pass.
4. Test app isolation: a POS client cannot call Waiter/HRMS routes; a user with no app subscription cannot enter its branch; revoking one app role does not revoke another app's access.
5. Test public ordering without staff sign-in; guest status requires a valid order-specific token.
6. Test HRMS as its own interface/build and confirm non-HRMS apps cannot use HRMS client binding.
7. Verify all unsupported workflows remain visibly unavailable rather than returning fabricated success or sample operational data.

## Evidence

- Backend PR #42: https://github.com/abilashambattmukundan/RestaurantERP-Backend/pull/42
- Backend application entitlement routes: `src/RestaurantERP.Api/Licensing/ApplicationEntitlementEndpoints.cs`
- Backend customer application routes: `src/RestaurantERP.Api/OnlineOrdering/CustomerApplicationEndpoints.cs`
- Backend branch authorization: `src/RestaurantERP.Application/Branches/BranchService.cs`
- Backend app-specific access filters: `src/RestaurantERP.Api/Security/ApplicationSubscriptionAccessExtensions.cs`
- Backend app client binding: `src/RestaurantERP.Api/Security/ApplicationClientBindingExtensions.cs`


## POS cashier session integration

- POS register now mounts `CashierSessionPanel` above order entry.
- The panel loads the active branch session, opens a register with opening float, records paid-in/paid-out cash movements with a fresh idempotency key, and closes with counted cash.
- The displayed expected drawer cash and variance are server-calculated; the frontend does not calculate authoritative cash balances.
- Backend routes: `GET/POST /api/v1/branches/{branchId}/pos/cashier-session`, with `/open`, `/movements`, and `/close` actions.
- Authorization: POS client binding, POS application entitlement, `cash-management` feature, and BranchManager/Cashier branch role.
- Scope limitation: one open session per branch, not per physical register/device. Multi-till isolation, cash refund/reversal accounting, receipt/reprint, cash drawer hardware and approval thresholds remain separate release work.


## Waiter live table-service integration

- Waiter Floor now refreshes the backend floor snapshot every 15 seconds and displays occupied/free status derived from active orders, active-order count/IDs, and waiter assignment.
- Waiters can assign a table to themselves and release their assignment.
- Staff can transfer active orders from one table to another or merge active orders from multiple source tables into a target table.
- Backend API routes are under `/branches/{branchId}/waiter/floor`: GET floor, POST `tables/{tableId}/assign-to-me`, DELETE `tables/{tableId}/assignment`, POST `tables/{tableId}/transfer`, and POST `tables/merge`.
- Transfer and merge actions are server-authoritative and update order table/area references. Closed orders are not moved.
- Limitations still open: manager assignment to another waiter via staff directory, physical merged-table layout metadata, split bills/item-level bill allocation, and end-to-end acceptance against a deployed backend.


## Amount-based split settlement

- POS and Waiter order workspaces now allow staff to enter a partial payment amount or leave it blank to collect the full outstanding balance.
- The UI displays the captured balance and outstanding amount, allows multiple partial collections, and blocks duplicate checkout while a gateway payment is pending.
- Waiter dine-in payment collection uses the Waiter `table-service` entitlement; POS payment collection remains behind the POS `payments` feature.
- Backend request: `StartPaymentRequest` accepts optional `amount`; server validates the amount against the outstanding order balance and keeps payment idempotency.
- Not yet included: item/seat-based allocation, named guest bill splits, separate printable bill receipts and payment refund/reversal workflows.

Cashier session access uses the POS `payments` entitlement. Backend also rejects paid-out movements above the expected drawer balance and persists signed closing variance. The cashier session is still branch-level, not per physical till/device.


## Kitchen station routing and preparation snapshots

- Kitchen board includes station setup, product-to-station routing, station filters, and station/preparation details on each ticket.
- Backend routes: `GET/POST /branches/{branchId}/kitchen/stations`, `GET /branches/{branchId}/kitchen/product-routes`, `PUT/DELETE /branches/{branchId}/kitchen/products/{productId}/station`.
- Branch managers configure stations and product routing. Kitchen staff can view the configuration and operate tickets.
- On order confirmation, the backend resolves the branch-specific product route and snapshots station name, product preparation instructions and estimated preparation minutes onto the ticket. Later recipe/routing changes do not rewrite existing tickets.
- All eight frontend application CI jobs, including Kitchen, passed for the current integration baseline. Production deployment and real kitchen hardware/display acceptance are still required.


## Token Display device API integration (2026-12-13)

- The Token Display frontend service exposes BranchManager device provisioning, credential rotation, revocation and the anonymous kiosk feed.
- Provisioning and rotation return a one-time device credential. The frontend API service sends it only in the `X-Token-Display-Key` request header when requesting the kiosk feed; it does not put credentials in route/query parameters.
- Backend implementation and contract: draft backend PR #44, stacked on PR #42. The backend stores only a SHA-256 hash and scopes each device to one organization/branch.
- Frontend service tests cover all four API operations. All eight frontend app CI jobs passed for the API-service update.
- Remaining: build the device-management UI, implement a secure kiosk enrollment flow and verify unattended kiosk behavior on physical hardware. Do not store credentials in analytics, logs or URL state.

## POS receipt printing (2026-12-13)

- POS order workspace now offers a browser-printable payment receipt with order number, branch name, channel/table, item lines, subtotal, tax, total and payment status lines.
- The action supports printing again from the currently loaded order after refreshing its server response.
- The POS client calls the server receipt-print endpoint before opening the browser print dialog. Each print/reprint is recorded against the order and can be retrieved through the print-history endpoint. The receipt remains an operational payment receipt, not a tax invoice or immutable archived snapshot. Sequential fiscal numbering, branch legal/tax identity and receipt-template configuration remain release gaps.
- Waiter order entry does not expose this POS print action.


## Token Display device-management interface (2026-12-13)

- Token Display workspace exposes a branch-scoped device-management panel.
- Branch managers can provision a named display, view active/revoked device records, rotate credentials, and revoke compromised devices.
- Newly provisioned/rotated credentials are shown once with an explicit secure-transfer warning and a copy action. The list endpoint never returns credentials or hashes.
- The panel displays backend authorization failures rather than assuming all Token Display users can administer devices.
- Frontend validation passed for all eight application builds, TypeScript checks, feature-boundary guards, application-isolation guards and unit tests at commit `2691aa1a07ac1acaaaf7984ef76c674961e0ae25`.
- This UI depends on backend draft PR #44 and cannot be released before the backend routes are deployed.


### Unattended Token Display kiosk route

- The Token Display application exposes `/kiosk` outside the staff-authenticated application shell.
- A kiosk operator enters the branch UUID and the device credential issued by a BranchManager. The page calls the anonymous, credential-gated public feed and refreshes the queue every four seconds.
- The credential is held only in component memory, is not placed in the URL, browser storage, or React Query cache key, and the public-feed query cache is cleared on disconnect.
- The public view displays only order number and preparation/ready status. It does not expose customer identity, payment data, table identifiers or internal order IDs.
- Re-enter the credential after a page reload. Persistent credential installation in a managed device vault, remote health/last-seen telemetry, and physical kiosk acceptance remain production tasks.


## Existing Waiter bill-split recovery (2026-12-14)

- Waiter Order now accepts an existing order ID and reloads the order from the branch-authorized order API.
- The page then loads the persisted bill split through the Waiter branch/order bill-split endpoint and initializes the bill panel from the server response.
- Draft splits restore their persisted participant allocations and continue to use server-calculated line amounts; finalized splits restore guest balances and payment state.
- No split data or payment balances are reconstructed from browser storage. If the order is outside the selected branch or the split is unavailable, the API error is shown and no local success state is fabricated.
- Frontend CI run #49270092413 passed all eight application jobs on the updated Waiter branch head, including TypeScript, component-size, feature-boundary, application-isolation, unit tests and app builds.
- Operational limitation: recovery currently requires the order UUID. A staff-friendly branch-scoped order-number search endpoint and UX remains a separate follow-up.


## POS cashier-session payment enforcement (2026-12-14)

- POS checkout must call `POST /api/v1/branches/{branchId}/pos/cashier-session/orders/{orderId}/payments`.
- The backend verifies the order belongs to the selected branch and requires an open cashier session before accepting the POS payment request.
- Waiter checkout continues to use `POST /api/v1/orders/{orderId}/payments`; do not route Waiter payments through the POS register endpoint.
- The register lifecycle remains `GET /api/v1/branches/{branchId}/pos/cashier-session/`, `POST .../open`, `POST .../movements`, and `POST .../close`.
- Frontend POS CI run 49271074042 passed all eight application jobs, including the POS build and validation.
- Backend CI run 49271106433 is validating the API and PostgreSQL integration test suite; do not treat the backend change as accepted until that run succeeds.
