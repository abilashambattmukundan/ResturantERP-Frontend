# API Contract Register

This register distinguishes contracts mapped on backend `main` from contracts introduced on backend PR #42. Do not infer endpoints, verbs or payloads from UI components.

## Backend main — currently mapped

- Staff identity: `GET /api/v1/identity/me`.
- Organization and signed installation license: `GET /api/v1/organizations/current`, `GET /api/v1/organizations/current/license`.
- Legacy branch administration: `GET /api/v1/branches/` and branch CRUD. This route requires Management entitlement; it is not a universal app branch-discovery endpoint.
- Catalog: `/api/v1/catalog`; see backend `docs/catalog-and-fulfilment.md`.
- Staff orders: `POST /api/v1/branches/{branchId}/orders/`, `GET /api/v1/orders/{orderId}`, confirm, cancel and staff payment routes.
- Kitchen: `GET /api/v1/branches/{branchId}/kitchen/tickets`, `PATCH /api/v1/branches/{branchId}/kitchen/tickets/{ticketId}/status`.
- Guest order create/payment: `POST /api/v1/public/branches/{branchId}/orders` and `POST /api/v1/public/branches/{branchId}/orders/{orderId}/payments`.
- Dining: `/api/v1/branches/{branchId}/dining-areas` and `dining-tables`; see backend `docs/dining-area-pricing-api.md`.
- HRMS: `/api/v1/hrms`; see backend `docs/hrms-api.md`.

## Backend PR #42 — target contract, not yet released on main

The frontend branch integrates with these contracts from backend commit `0a1096164d1a6eca9afbd4e805d8a3eb9d431448`:

- `GET /api/v1/me/applications` — `CurrentApplicationAccessResponse[]`; each record includes `applicationCode`, `subscriptionStatus`, `isSubscriptionEffective`, `features` and branch access summary.
- `GET /api/v1/applications/{applicationCode}/branches` — object containing `application`, `organizationId` and `branches[]`; each branch has `id`, `name`, `code`, `timeZoneId`, `role`, `isEnabled`, `features`.
- `GET /api/v1/branches/{branchId}/operations/menu?channel=DineIn|Takeaway|Delivery` — staff menu; POS and Waiter client binding and application role determine access.
- `GET /api/v1/branches/{branchId}/waiter/floor` — Waiter-only floor configuration read; does not use Management-only dining administration routes.
- `GET /api/v1/public/branches/{branchId}/menu` — anonymous Online Ordering menu.
- `GET /api/v1/public/branches/{branchId}/orders/{orderId}/status` — anonymous guest status, protected by `X-Guest-Order-Token`.
- `GET /api/v1/branches/{branchId}/token-display/active-orders` — Token Display app binding, role and commercial feature protected.

Do not release the frontend entitlement integration until backend PR #42 is merged, deployed and its production CI gates pass. Do not substitute the Management-scoped `/branches/` route when application branch access is needed.

### Commercial administration and checkout — backend PR #42 target

- `GET /api/v1/subscriptions/applications` — list organization application subscriptions.
- `GET /api/v1/subscriptions/applications/{applicationCode}/branches` — list all branch entitlements for one application.
- `PUT /api/v1/subscriptions/applications/{applicationCode}/branches/{branchId}` — enable/disable a branch and configure a subset of subscribed features.
- `POST /api/v1/subscriptions/applications/{applicationCode}/cancel` — cancel one application subscription without affecting other applications.
- `GET /api/v1/subscriptions/audit-events?take=...` — recent subscription and access audit events.

- `GET /api/v1/subscriptions/users/{membershipId}/applications/roles` — list active and revoked app/branch role assignments for one membership.
- `PUT /api/v1/subscriptions/users/{membershipId}/applications/{applicationCode}/branches/{branchId}/role` — assign or replace one app/branch role.
- `DELETE /api/v1/subscriptions/users/{membershipId}/applications/{applicationCode}/branches/{branchId}/role` — revoke the assignment without deleting its audit history.
- `GET /api/v1/customer/subscription-bundles` — active server-priced bundle catalogue.
- `POST /api/v1/customer/subscription-checkouts` — create an idempotent one-time checkout for selected organization-owned branches.
- `GET /api/v1/customer/subscription-checkouts/{checkoutId}` — poll payment/provisioning state. Frontend must not activate entitlements from the browser callback; the signed Razorpay webhook is authoritative.

## Authorization constraints

Staff tokens are Microsoft Entra API access tokens. Production API access must validate issuer, tenant, audience, lifetime, signature and the approved calling client ID (`azp`). The backend resolves active membership and application-specific branch roles from PostgreSQL using the immutable tenant/object ID pair. Never trust client-supplied organization IDs, emails or token-provided RestaurantERP roles.

Guest Online Ordering is anonymous by design. Guest menu and status routes must enforce the Online Ordering subscription/feature; order status must additionally verify the possession token. Guests do not receive staff tokens and do not need to sign in.

HRMS remains a separately licensed interface. HRMS branch discovery must use the HRMS-specific entitlement route, not Management branch administration.

## Known release blockers

- POS cashier sessions, cash float, paid-in/paid-out, cash variance, receipts/reprint and discount approvals.
- Waiter table transfer, merge, split bill and assigned-table workload.
- Kitchen station routing/configuration and recipe/instructions presentation.
- Token Display customer-facing unauthenticated display provisioning and safe access mechanism; current active-orders API is staff app-bound.
- Operations analytics, operational pulse API and shift operations beyond existing inventory/procurement/finance APIs.
- Subscription billing renewals, refunds/credit notes, dunning and recurring mandate/autodebit; backend PR #42 describes a one-time checkout/manual renewal scope.
- End-to-end deployment verification for eight distinct Entra clients, per-app redirect URIs, CORS, production secrets and dedicated-installation subscription synchronization.

## Feature integration acceptance

For each feature record: endpoint, verb, route/query/body DTO, response DTO, validation/error codes, app client binding, app entitlement/feature, role, organization/branch scope, pagination, idempotency, realtime event contract, loading/empty/error/forbidden/offline UI states and PostgreSQL authorization tests. A frontend build or mocked unit test is not proof of backend availability.

## POS registers, till sessions and refund settlement — backend PR #53

The POS register selector and cashier panel in this branch require backend PR #53, stacked after the Operations, Waiter and Token Display integration chain.

- `GET /api/v1/branches/{branchId}/pos/cashier-session/registers` — list branch registers and open-session status.
- `POST /api/v1/branches/{branchId}/pos/cashier-session/registers` — manager creates a register with `{ code, name }`.
- `POST /api/v1/branches/{branchId}/pos/cashier-session/registers/{registerId}/deactivate` — manager deactivates a non-Main register after its till is closed.
- `GET /api/v1/branches/{branchId}/pos/cashier-session/registers/{registerId}/session` — fetch the selected register's open session.
- `POST /api/v1/branches/{branchId}/pos/cashier-session/open` — open a till with `{ openingFloat, currencyCode, registerId }`.
- `POST /api/v1/branches/{branchId}/pos/cashier-session/movements` — record idempotent paid-in/paid-out cash movement with `registerId`.
- `POST /api/v1/branches/{branchId}/pos/cashier-session/close` — close and reconcile the selected register's drawer.
- `POST /api/v1/branches/{branchId}/pos/cashier-session/orders/{orderId}/payments` — create POS cash/card/UPI payment with `registerId`.
- `POST /api/v1/orders/{orderId}/receipt/print` — record a receipt print/reprint (requires a captured payment).
- `GET /api/v1/orders/{orderId}/receipt/print-history` — retrieve the audited print number and timestamp history. The POS workspace displays this as the Receipt Archive.
- Refund request, approve/reject, cash/provider settlement and provider reconciliation use `/pos/cashier-session/payments/{paymentId}/refund-requests` routes.

Omitting `registerId` on legacy till/payment requests defaults to the protected Main Register. New POS UI always sends the selected register ID. Each branch can have multiple concurrent open tills, but only one per physical register. Cash drawer calculations and cash refund payouts are register-scoped.
