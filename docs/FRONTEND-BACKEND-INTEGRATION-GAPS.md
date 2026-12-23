# Frontend ↔ Backend integration status

**Current owner:** `kannanambatt0606`  
**Frontend:** [ResturantERP-Frontend](https://github.com/kannanambatt0606/ResturantERP-Frontend)  
**Backend:** [RestaurantERP-Backend](https://github.com/kannanambatt0606/RestaurantERP-Backend)

This file replaces the earlier integration snapshot. The previous document referred to draft PRs that have since been merged, used superseded repository links, and described some authentication and integration flows that are no longer current. Use [Product readiness](PRODUCT-READINESS.md) and [API contract register](API-CONTRACT-REGISTER.md) for the current frontend view.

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

- Management's inventory, orders, payments and advanced reports still need full, dedicated workflows rather than the generic in-progress fallback.
- Operations analytics and discount-sales eligibility require the outstanding backend correction and paired frontend correction to be merged only after backend execution and PostgreSQL validation.
- POS hardware acceptance remains for printers, cash drawers, physical tills and sequential fiscal receipt requirements.
- Kitchen and Token Display need unattended hardware/device acceptance and health/rotation operations.
- Online Ordering needs real Razorpay credentials, verified webhooks and complete refund/payment retry acceptance.
- HRMS needs configured real email delivery, payroll statutory policy, employee payout acceptance and attendance-device rollout.
- Subscription recurring mandate, automatic renewal, dunning and proration require separate commercial lifecycle implementation and provider acceptance.
- All deployments still require real tenant/client IDs, HTTPS origins/CORS, secret-manager configuration, immutable signed image deployment, encrypted off-host backups, a tested restore drill, telemetry, load/recovery and security/accounting/payroll reviews.

Do not present the product as production-ready until these release gates have evidence.