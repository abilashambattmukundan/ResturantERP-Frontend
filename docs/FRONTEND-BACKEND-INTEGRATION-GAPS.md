# Frontend ↔ Backend integration status

**Current owner:** `kannanambatt0606`  
**Frontend:** [ResturantERP-Frontend](https://github.com/kannanambatt0606/ResturantERP-Frontend)  
**Backend:** [RestaurantERP-Backend](https://github.com/kannanambatt0606/RestaurantERP-Backend)

This file replaces the earlier integration snapshot. The route gaps identified in the 2026-12-27 audit were addressed by frontend PR #57, now merged to main. Use [Product readiness](PRODUCT-READINESS.md) and [API contract register](API-CONTRACT-REGISTER.md) for the current frontend view.

## Verified source contracts

- Customer staff authentication is RestaurantERP-managed; staff access tokens are customer API tokens resolved against active membership in PostgreSQL.
- Microsoft Entra is reserved for platform administrators on the separate provisioner API.
- Application access is checked using commercial subscription state and application-specific feature entitlements.
- Branch discovery is app-specific: `GET /api/v1/applications/{applicationCode}/branches`.
- Customer Online Ordering is guest-first and does not require staff sign-in.
- Public guest order status uses an order-specific guest token.
- Token Display kiosk feed uses a branch/device-bound credential; the raw key is not placed in a URL.
- POS, Waiter, Kitchen, Operations and HRMS APIs enforce application binding, branch roles and feature entitlements on the backend.

## Paired workflow validation

Frontend source CI validates all eight app builds, typechecks, feature boundaries, isolation guards and unit tests. Backend validation must additionally pass the .NET Release build, full unit suite, PostgreSQL integration suite, Docker image and EF migration bundle.

CI is not runtime acceptance. The paired versions must still be deployed to an isolated staging customer/provisioner environment and exercised using real app-client registrations, sample operational transactions and the correct customer-specific secrets.

## Current known release gaps

The following source-backed workflows are merged. Their final customer-facing acceptance remains dependent on staging evidence:

- Management inventory, stock counts, waste posting/history, order/payment drill-down and advanced organization sales reporting (branch comparisons, daily trend, channel mix, top products, captured payment methods and cancellation totals).
- Operations sales, waste and discount analytics, including the separation of approved versus pending/rejected discount requests in realized-sales reporting.
- The Management report's UTC daily aggregation and event-timestamp semantics need verification against representative branch-local business data and customer accounting expectations.

Remaining release gaps are environment, provider, hardware and operational acceptance:

- POS hardware acceptance remains for printers, cash drawers, physical tills, concurrent registers and sequential fiscal receipt requirements.
- Kitchen and Token Display need unattended hardware/device acceptance, reconnect/recovery and health/rotation operations.
- Online Ordering needs production Razorpay credentials, verified webhooks and complete refund/payment retry acceptance.
- HRMS needs configured real email delivery, statutory payroll policy, employee payout acceptance and attendance-device rollout.
- Commercial recurring subscription source workflows are now present: customer-signed purchase handoff, Management recurring checkout/history/cancellation UI, provisioner recurring contracts/charge ledger/webhook handling and verified entitlement projection. Real Razorpay test-mode lifecycle acceptance remains open. Signed commercial subscription snapshot delivery from provisioner to customer is still operator-invoked (outbox/acknowledgement/retry/dead-letter automation remains open); proration is out of scope for the first release.
- The migration bundle has passed clean-database CI application and repeatability. A representative existing-database upgrade, data/index verification and rollback/recovery procedure remain open.
- All deployments still require real tenant/client IDs, HTTPS origins/CORS, secret-manager configuration, immutable signed image deployment, encrypted off-host backups, a tested restore drill, telemetry, load/recovery and independent security/accounting/payroll reviews.

Do not present the product as production-ready until these release gates have evidence.