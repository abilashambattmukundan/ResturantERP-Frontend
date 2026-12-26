# RestaurantERP API and integration contract register

## Current integration targets

- Frontend `main`: `56f9a3b514287df7677602a993161053933cf6f3`. [Post-merge CI run 51993065075](https://github.com/kannanambatt0606/ResturantERP-Frontend/actions/runs/51993065075) passed all eight application jobs and offline POS Chromium acceptance.
- Backend `main`: `844157260b28557816d75a95387b7f27eba5471c`. [Post-merge CI run 51980995836](https://github.com/kannanambatt0606/RestaurantERP-Backend/actions/runs/51980995836) passed .NET build/tests, PostgreSQL integration tests, production Docker/EF migration bundle, clean-database migration application/repeatability and previous-release schema upgrade/data/index/repeatability checks.

Management advanced sales reporting shipped in backend PR #85 and frontend PR #40. Frontend route wiring PR #57 is also merged; its route registry covers every configured module across the seven staff workspaces and is protected by exhaustive registry tests. The current exact `main` heads and post-merge CI evidence are shown above.

A green CI result proves the checked source and tests. It does not prove a customer deployment, a representative existing-database upgrade, a real payment provider, an external bank integration or physical device acceptance. Complete the paired runtime acceptance gates below before production approval.

## Shared application access

Customer staff authenticate with RestaurantERP-managed accounts. The customer API issues short-lived HMAC-SHA256 staff access tokens and rotates application-specific refresh sessions through HttpOnly cookies. Customer staff do not use Microsoft Entra tokens to call the customer API.

The backend resolves the token subject to an active database membership. It loads the current organization, user, role and branch grants from PostgreSQL. Token-provided role, organization or branch claims are not authorization sources. Protected routes enforce application-client binding, active application subscription, branch role and feature entitlement.

Microsoft Entra ID is reserved for authorized platform administrators on the separate provisioner deployment. The platform-administrator client must use its dedicated provisioner API base URL. Never send a provisioner token to the customer API.

Application branch discovery uses:

- `GET /api/v1/identity/me` for the current staff identity.
- `GET /api/v1/me/applications` for effective application subscriptions and branch access.
- `GET /api/v1/applications/{applicationCode}/branches` for enabled branches and application-specific role/features.
- `GET /api/v1/organizations/current/license` for the signed installation/deployment license. This endpoint is not the commercial subscription source.

The legacy Management branch administration route is not a substitute for application-specific branch discovery.

## Operational application contracts

### Management

Management API routes are under `/api/v1/management`. They require OrganizationAdmin authorization, Management application-client binding, effective Management subscription and feature access, and the enabled Management branch scope.

Inventory:

- `GET /api/v1/management/inventory` returns the paginated inventory summary for the caller's enabled Management branches.
- `GET /api/v1/management/inventory/{branchId}/batches` returns branch-scoped batches with ledger-derived physical on-hand and unreserved available quantities.
- `POST /api/v1/management/inventory/{branchId}/stock-counts` posts a physical count and its variance movement.
- `GET /api/v1/management/inventory/{branchId}/stock-counts` lists paginated count history.
- `GET /api/v1/management/inventory/{branchId}/stock-counts/{stockCountId}` returns a count and its batch lines.
- `POST /api/v1/management/inventory/{branchId}/waste` posts reason-coded waste against unreserved available stock.
- `GET /api/v1/management/inventory/{branchId}/waste` lists paginated waste history.
- `GET /api/v1/management/inventory/{branchId}/waste/{wasteRecordId}` returns a waste record and its batch lines.

Stock-count and waste commands use idempotency keys, organization-scoped transactions and audit/outbox records. Stock counts cannot reduce physical stock below reserved order quantities. Waste cannot consume reserved stock. The branch's configured time zone controls the stock-count calendar date.

Orders and payments:

- `GET /api/v1/management/orders` returns paginated order summaries with branch, date, status and search filters.
- `GET /api/v1/management/orders/{orderId}` returns a read-only order detail with item snapshots and payment lifecycle summaries.
- `GET /api/v1/management/payments` returns paginated payment summaries with branch, date, status, method and search filters.
- `GET /api/v1/management/payments/{paymentId}` returns a read-only payment detail.

Order detail reports gross captured, refunded, net paid and amount due values. It does not expose guest contact information, gateway credentials or idempotency keys. These detail endpoints do not fulfil orders, settle payments, issue refunds or reconcile provider settlements. POS and Waiter own fulfilment. Operations owns refund and reconciliation workflows.

Sales reporting:

- `GET /api/v1/management/reports/sales` returns organization sales totals and branch comparisons for the requested explicit UTC window. The caller cannot supply organization or branch IDs; the backend derives branch scope from effective Management subscription entitlements and confirms branch ownership.
- `orderValueByCurrency`, `capturedPaymentsByCurrency` and `refundedPaymentsByCurrency` remain separated by currency; values are never combined across currencies.
- `salesByChannel` groups realized sales by service channel and currency.
- `dailySales` groups realized sales by UTC calendar date and currency.
- `topProducts` returns up to ten products per currency, ordered by net pre-tax line subtotal. Quantities retain the product's base unit; the line subtotal reflects discount allocations.
- `capturedPaymentsByMethod` groups gross captured payments by payment method and currency, including transactions subsequently refunded.
- `hourlySales` groups eligible orders into the branch's local clock hours (0–23) using its configured time zone. Results are separated by branch and currency, include zero-order hours for represented branch/currency pairs, and label the three busiest and three quietest hours in the selected UTC report window.
- `cancelledOrdersByCurrency` groups cancelled orders by the cancellation event timestamp, not the original order-creation timestamp.
- Realized sales exclude cancelled orders and pending/rejected discount requests. Captured-payment and refunded-payment totals use their respective payment event timestamps. These are separate accounting views, not a single net-cash figure.

### POS

- Register administration: `/api/v1/branches/{branchId}/pos/cashier-session/registers`.
- Register session reads: `/api/v1/branches/{branchId}/pos/cashier-session/registers/{registerId}/session`.
- Open/close till and cash movements: `/api/v1/branches/{branchId}/pos/cashier-session/open`, `/movements` and `/close`.
- Payment: `POST /api/v1/branches/{branchId}/pos/cashier-session/orders/{orderId}/payments`. The request includes the selected register.
- Discount policy administration and order approvals: `/api/v1/branches/{branchId}/pos/discount-policies` and `/api/v1/branches/{branchId}/pos/orders`.
- Refund request, approval/rejection, cash/provider settlement and provider reconciliation use `/api/v1/branches/{branchId}/pos/cashier-session/payments/{paymentId}/refund-requests` and its decision/settlement subroutes.
- Receipt print and audited print history: `POST /api/v1/orders/{orderId}/receipt/print` and `GET /api/v1/orders/{orderId}/receipt/print-history`.

Register creation/deactivation is BranchManager-only. Cashier operations require the appropriate branch role and an open session on the selected register. The Main Register remains the protected default for legacy requests that omit a register ID.

The POS client also supports encrypted, branch/user-scoped offline order drafts in IndexedDB. Offline cash capture is optional and card/UPI remain online-only. Reconnect creates and confirms the order through the normal order API and then records any cash against the original register using stable order/payment idempotency keys. This does not introduce a separate offline API; Kitchen only receives the order after server confirmation. See OFFLINE-POS-OPERATIONS.md for conflict and staging contract.

### Waiter

- Floor and active staff directory: `GET /api/v1/branches/{branchId}/waiter/floor` and `/waiter/floor/staff`.
- Assignment/reassignment and release, table-order transfer, physical table merge and merge-group release use the branch-scoped `/waiter/floor` routes.
- Guest-level bill splitting, allocation, participant settlement and receipts use `/api/v1/branches/{branchId}/orders/{orderId}/bill-split` and its participant subroutes.

The UI displays a verified staff name when the backend can resolve one. Otherwise it displays `Name unavailable`. It does not expose the Object ID as a display name or allow ambiguous reassignment. Live Graph lookup remains deferred and optional.

### Kitchen

- Ticket queue and status: `/api/v1/branches/{branchId}/kitchen/tickets`.
- Stations, product routing, dispatch board and ticket dispatch are branch-scoped under `/api/v1/branches/{branchId}/kitchen`.
- Ingredient catalog, versioned recipe editing/approval/activation, recipe cost and yield variance use the same Kitchen application scope.
- Waste recording is branch-scoped and posts through inventory controls.

See backend `docs/kitchen-production-read-models.md` for detailed lifecycle and DTO contracts. Kitchen ticket projections include current catalog product voice aliases. The selected speech language is used to match custom menu aliases; ambiguous matches are not applied until staff confirm the target transition.

### Online Ordering

- Public menu: `GET /api/v1/public/branches/{branchId}/menu`.
- Guest order: `POST /api/v1/public/branches/{branchId}/orders`.
- Guest payment: `POST /api/v1/public/branches/{branchId}/orders/{orderId}/payments`.
- Guest status: `GET /api/v1/public/branches/{branchId}/orders/{orderId}/status`, with the order-specific `X-Guest-Order-Token` header.

The customer flow is anonymous. Customer sign-in is not mandatory. The API stores only a hash of the high-entropy guest token. Payment status is authoritative only after verified provider webhook processing. Failed payments can be retried with a fresh idempotency key when no payment is pending.

### Token Display

- Staff active-order feed: `GET /api/v1/branches/{branchId}/token-display/active-orders`.
- Device administration: `/api/v1/branches/{branchId}/token-display/devices` with rotate and revoke subroutes.
- Public kiosk feed: `GET /api/v1/public/branches/{branchId}/token-display/orders`, authenticated by the branch-bound `X-Token-Display-Key` header.

Device credentials are issued once, stored only as hashes, and invalidated by rotation or revocation. The public projection is limited to token/order number, status and timestamps.

### Operations

- Shift lifecycle: `/api/v1/branches/{branchId}/operations/shifts` with schedule, start, complete and cancel actions.
- Branch pulse: `GET /api/v1/branches/{branchId}/operations/pulse`.

Operations access is application-licensed and branch-scoped. Totals remain separated by currency. Validate business-date and time-zone behavior with representative staging data.

### HRMS

HRMS is a separately licensed application with branch-scoped employee, recruitment, attendance, shift, leave, payroll, payslip, payout and self-service routes under `/api/v1/hrms`. It uses HRMS-specific branch discovery and capability checks. Do not substitute Management branch administration.

Employee attendance security routes:

- Manager device administration: `GET/POST /api/v1/hrms/attendance/devices?branchId={id}`, `POST /api/v1/hrms/attendance/devices/{deviceId}/rotate?branchId={id}` and `DELETE /api/v1/hrms/attendance/devices/{deviceId}?branchId={id}`.
- Employee QR challenge: `POST /api/v1/hrms/my/attendance/qr-challenges?branchId={id}` with `{ deviceId }`. The challenge expires after 60 seconds and is one-use.
- Kiosk redemption: `POST /api/v1/hrms/attendance/kiosk/{branchId}/devices/{deviceId}/qr/redeem` with `X-Kiosk-Credential`. This route is transport-anonymous but requires the one-time-issued, branch/device-bound kiosk secret. It atomically consumes the challenge and returns employee identity. QR redemption verifies presence and identity. It does not create a punch. The employee must still use the normal authenticated punch workflow and satisfy branch GPS policy.
- Employee PIN: `PUT /api/v1/hrms/my/attendance-pin?branchId={id}` and `POST /api/v1/hrms/my/attendance-pin/verify?branchId={id}`.
- Manager PIN reset: `POST /api/v1/hrms/attendance/employees/{employeeId}/pin/reset?branchId={id}`.

Device credentials and QR tokens are stored only as hashes on the server. Raw kiosk credentials are returned once and held in platform secure storage on the device. Rotation/revocation, challenge replay protection, branch/tenant checks, PIN hashing/lockout and audit events are enforced by the backend.

See backend `docs/hrms-api.md` for the detailed contract.

## Automated validation

Frontend PR #57 CI run 51992887505 and post-merge `main` run 51993065075 both passed all nine jobs: eight application typecheck/component-size/feature-boundary/application-isolation/unit-test/build jobs plus offline POS Chromium browser acceptance. The route registry test confirms every configured module ID in the seven staff applications has an explicit route target and every target resolves to a ModulePage case.

Backend post-merge `main` run 51980995836 passed API build/tests, PostgreSQL integration tests, deployment script validation, production Docker image/EF migration-bundle build, clean-database migration application/repeatability and previous-release schema upgrade with existing data/index preservation and repeatability.

CI validates source and test behavior. It does not validate provider accounts, a customer deployment, physical hardware, an existing-customer database upgrade or a migration performed in a deployed environment.

## Production and paired-runtime acceptance still required

- Deploy the exact frontend and backend `main` commits together to an isolated staging environment. The clean-database migration bundle is exercised by CI; verify the ordered upgrade path against a representative existing customer database and confirm data/index preservation.
- Verify application-client registrations, issuer/tenant/audience/allowed-client configuration, CORS, HTTPS, secret storage and branch/role grants. Entra live Graph name lookup is deferred by request and is not part of the current operational completion gate.
- Exercise POS concurrent registers, cash reconciliation, discount approvals, refund accounting/provider settlement, receipt print/reprint and real printer/cash-drawer hardware.
- Exercise Waiter reassignment, physical table merge/release, split allocations, participant payments and guest receipts.
- Exercise Kitchen station routing, dispatch, recipe approval/version activation, costing, yield variance and inventory handover.
- Exercise Management stock counts, waste posting, order/payment drill-down, organization sales, branch comparisons, UTC daily trend, channel mix, top products, captured payment methods, cancellations, date filters and tenant/branch access with representative data.
- Exercise anonymous guest checkout, payment retry, signed webhook settlement and guest-token status.
- Enroll a real attendance kiosk. Test QR pairing, one-time challenge expiry/replay rejection, secure credential persistence after sign-out, rotation/revocation and camera permissions on physical devices.
- Validate Operations shift lifecycle, branch-local business dates, pulse metrics and analytics against representative transactions.
- Validate HRMS employee lifecycle, attendance automation, leave, payroll approval, payslips and external payout reconciliation.
- Complete backup/restore, telemetry/alerting, load/resilience, security review and accounting/payroll review.

Do not mark production acceptance complete until these runtime and external gates have evidence.
