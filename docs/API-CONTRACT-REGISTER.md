# RestaurantERP API and integration contract register

## Integration targets

- Frontend integration: `main` (integrated through [PR #14](https://github.com/abilashambattmukundan/ResturantERP-Frontend/pull/14)).
- Backend integration: `main` (integrated through [PR #59](https://github.com/abilashambattmukundan/RestaurantERP-Backend/pull/59), merge commit `63b06d9`).
- Backend post-merge CI and the frontend eight-application web CI have passed. The Flutter employee application and its native build workflow have been removed from the frontend repository.

A green CI result proves the checked source and tests, not a customer deployment or physical device acceptance. Use the paired runtime acceptance gates below before production approval.

## Shared application access

Authenticated workspaces use Microsoft Entra API access tokens, application-client binding, active database-backed organization membership, signed application entitlements and branch-scoped roles. The backend must resolve membership and branch access from immutable tenant/object identity; never trust client-supplied organization IDs, emails or token-provided RestaurantERP roles.

Application branch discovery uses:

- `GET /api/v1/applications/{application}/branches` — application-scoped active branches and caller branch grants.

The legacy Management branch administration route is not a substitute for application-specific branch discovery.

## Operational application contracts

### POS

- Register administration: `/api/v1/branches/{branchId}/pos/cashier-session/registers`.
- Register session reads: `/api/v1/branches/{branchId}/pos/cashier-session/registers/{registerId}/session`.
- Open/close till and cash movements: `/api/v1/branches/{branchId}/pos/cashier-session/open`, `/movements`, and `/close`.
- Payment: `POST /api/v1/branches/{branchId}/pos/cashier-session/orders/{orderId}/payments`; the selected register is sent with the payment request.
- Discount policy administration and order approvals: `/api/v1/branches/{branchId}/pos/discount-policies` and `/api/v1/branches/{branchId}/pos/orders`.
- Refund request, approval/rejection, cash/provider settlement and provider reconciliation use `/api/v1/branches/{branchId}/pos/cashier-session/payments/{paymentId}/refund-requests` and its decision/settlement subroutes.
- Receipt print and audited print history: `POST /api/v1/orders/{orderId}/receipt/print` and `GET /api/v1/orders/{orderId}/receipt/print-history`.

Register creation/deactivation is BranchManager-only. Cashier operations require the appropriate branch role and an open session on the selected register. The Main Register remains the protected default for legacy requests that omit a register ID.

### Waiter

- Floor and active staff directory: `GET /api/v1/branches/{branchId}/waiter/floor` and `/waiter/floor/staff`.
- Assignment/reassignment and release, table-order transfer, physical table merge and merge-group release use the branch-scoped `/waiter/floor` routes.
- Guest-level bill splitting, allocation, participant settlement and receipts use `/api/v1/branches/{branchId}/orders/{orderId}/bill-split` and its participant subroutes.

The UI displays a verified staff name when the backend can resolve one; otherwise it displays `Name unavailable` and does not expose the Object ID as a display name or allow ambiguous reassignment. Live Graph lookup remains deferred and optional.

### Kitchen

- Ticket queue and status: `/api/v1/branches/{branchId}/kitchen/tickets`.
- Stations, product routing, dispatch board and ticket dispatch are branch-scoped under `/api/v1/branches/{branchId}/kitchen`.
- Ingredient catalog, versioned recipe editing/approval/activation, recipe cost and yield variance are exposed through the same Kitchen application scope.
- Waste recording is branch-scoped and posts through inventory controls.

See backend `docs/kitchen-production-read-models.md` for detailed lifecycle and DTO contracts.

### Online Ordering

- Public menu: `GET /api/v1/public/branches/{branchId}/menu`.
- Guest order: `POST /api/v1/public/branches/{branchId}/orders`.
- Guest payment: `POST /api/v1/public/branches/{branchId}/orders/{orderId}/payments`.
- Guest status: `GET /api/v1/public/branches/{branchId}/orders/{orderId}/status`, with the order-specific `X-Guest-Order-Token` header.

The customer flow is anonymous; customer sign-in is not mandatory. The API stores only a hash of the high-entropy guest token. Payment status is authoritative only after verified provider webhook processing; failed payments can be retried with a fresh idempotency key when no payment is pending.

### Token Display

- Staff active-order feed: `GET /api/v1/branches/{branchId}/token-display/active-orders`.
- Device administration: `/api/v1/branches/{branchId}/token-display/devices` with rotate and revoke subroutes.
- Public kiosk feed: `GET /api/v1/public/branches/{branchId}/token-display/orders`, authenticated by the branch-bound `X-Token-Display-Key` header.

Device credentials are issued once, stored only as hashes, and invalidated by rotation or revocation. The public projection is limited to token/order number, status and timestamps.

### Operations

- Shift lifecycle: `/api/v1/branches/{branchId}/operations/shifts` with schedule, start, complete and cancel actions.
- Branch pulse: `GET /api/v1/branches/{branchId}/operations/pulse`.

Operations access is application-licensed and branch-scoped. Totals remain separated by currency; business-date and time-zone behavior must be checked with representative staging data.

### HRMS

HRMS is a separately licensed application with branch-scoped employee, recruitment, attendance, shift, leave, payroll, payslip, payout and self-service routes under `/api/v1/hrms`. It uses HRMS-specific branch discovery and capability checks; do not substitute Management branch administration.

Employee attendance security routes:

- Manager device administration: `GET/POST /api/v1/hrms/attendance/devices?branchId={id}`, `POST /api/v1/hrms/attendance/devices/{deviceId}/rotate?branchId={id}`, and `DELETE /api/v1/hrms/attendance/devices/{deviceId}?branchId={id}`.
- Employee QR challenge: `POST /api/v1/hrms/my/attendance/qr-challenges?branchId={id}` with `{ deviceId }`; the challenge expires after 60 seconds and is one-use.
- Kiosk redemption: `POST /api/v1/hrms/attendance/kiosk/{branchId}/devices/{deviceId}/qr/redeem` with `X-Kiosk-Credential`. This route is transport-anonymous but requires the one-time-issued, branch/device-bound kiosk secret; it atomically consumes the challenge and returns employee identity. QR redemption verifies presence/identity; it does not itself create a punch. The employee must still use the normal authenticated punch workflow and satisfy branch GPS policy.
- Employee PIN: `PUT /api/v1/hrms/my/attendance-pin?branchId={id}` and `POST /api/v1/hrms/my/attendance-pin/verify?branchId={id}`.
- Manager PIN reset: `POST /api/v1/hrms/attendance/employees/{employeeId}/pin/reset?branchId={id}`.

Device credentials and QR tokens are stored only as hashes on the server; raw kiosk credentials are returned once and held in platform secure storage on the device. Rotation/revocation, challenge replay protection, branch/tenant checks, PIN hashing/lockout and audit events are enforced by the backend.

See backend `docs/hrms-api.md` for the detailed contract.

## Automated validation

The frontend integration branch must pass all eight app jobs: Management, POS, Waiter, Kitchen, Token Display, Online Ordering, Operations and HRMS. Each job runs TypeScript validation, component-size and feature-boundary guards, application-isolation checks, unit tests and an application build.

The backend integration branch must pass API build, unit tests, PostgreSQL integration tests, production Docker image build and EF migration bundle build. Automated CI validates source and test behavior; it does not validate external provider accounts, a customer deployment or physical hardware.

## Production and paired-runtime acceptance still required

- Deploy the exact frontend/backend integration heads together and apply/verify the ordered database migrations against a customer-like PostgreSQL database.
- Verify application-client registrations, issuer/tenant/audience/allowed-client configuration, CORS, HTTPS, secret storage and branch/role grants. Entra live Graph name lookup is deferred by request and is not part of the current operational completion gate.
- Exercise POS concurrent registers, cash reconciliation, discount approvals, refund accounting/provider settlement, receipt print/reprint and real printer/cash-drawer hardware.
- Exercise Waiter reassignment, physical table merge/release, split allocations, participant payments and guest receipts.
- Exercise Kitchen station routing, dispatch, recipe approval/version activation, costing, yield variance and inventory handover.
- Exercise anonymous guest checkout, payment retry, signed webhook settlement and guest-token status.
- Enroll a real attendance kiosk; test QR pairing, one-time challenge expiry/replay rejection, secure credential persistence after sign-out, rotation/revocation and camera permissions on physical devices.
- Validate Operations shift lifecycle, branch-local business dates, pulse metrics and analytics against representative transactions.
- Validate HRMS employee lifecycle, attendance automation, leave, payroll approval, payslips and external payout reconciliation.
- Complete backup/restore, telemetry/alerting, load/resilience, security review and accounting/payroll review.

Do not mark production accepted until these external gates have evidence. Keep operational integration branches separate from `main` until the paired release review is approved.
