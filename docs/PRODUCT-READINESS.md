# RestaurantERP Product Readiness

**Status:** active engineering product; not approved for customer production deployment.

This document separates source-level implementation from automated validation and environment-dependent acceptance. A page existing in the repository does not prove that the live customer workflow is complete.

## Product boundaries

The frontend has eight build targets: Management, POS, Waiter, Kitchen, Token Display, Online Ordering, Operations and HRMS. The backend is a .NET 10 modular monolith with customer and provisioner deployment roles, PostgreSQL persistence and separate authorization for customer staff and platform administrators.

Canonical repositories:

- Frontend: https://github.com/kannanambatt0606/ResturantERP-Frontend
- Backend: https://github.com/kannanambatt0606/RestaurantERP-Backend

## Frontend workflow map

| Application | Source-backed pages/workflows | Explicit follow-up |
|---|---|---|
| Management | Organization overview, branch management, identity/users, application licensing, catalogue, dining configuration | Inventory, orders, payments and advanced management reports remain generic/in-progress areas; subscription lifecycle needs live provider acceptance |
| POS | Register/order entry, active orders, cashier session, payments, receipts/reprint, discount policy/order approval and refund workflows | Physical till/printer/drawer acceptance, sequential fiscal receipt requirements and multi-register operational acceptance |
| Waiter | Floor/table state, table-side order entry, guest service requests, bill-split/participant workflow | Real branch/table/role acceptance, staff assignment and physical floor operations |
| Kitchen | Ticket board, station/product routing, dispatch, recipe/version controls, waste and production insights | Kitchen display hardware, alert acknowledgement, high-volume reconnect and shift acceptance |
| Token Display | Staff feed, settings, device provisioning/rotation/revocation, anonymous credential-gated kiosk | Secure managed device credential installation, kiosk watchdog/health and physical unattended display acceptance |
| Online Ordering | Anonymous menu, cart/checkout/status, guest service request | Real public-domain configuration, Razorpay credentials/webhooks, refunds and full guest journey acceptance |
| Operations | Pulse, shifts, procurement, stock, AP, accounting, bank reconciliation and settlements, sales/waste/discount analytics | Real bank/provider keys and statements, business-day/accounting reconciliation and production dataset acceptance |
| HRMS | Dashboard, employees, attendance/security/corrections, leave, manpower, recruitment, shifts, payroll and payouts | Live mail delivery, payroll statutory configuration, payout provider acceptance, employee self-service and device rollout |

### Shared frontend shell

The shared shell should show only real system state. Health/readiness is obtained from the backend's anonymous `/health/ready` endpoint; workspace search lists configured routes only. No generic notification/activity control should imply a backend workflow that is not implemented.

## Backend release gates

The backend includes customer staff authentication with database-authoritative membership/branch access; a separate Entra-protected provisioner; application/client binding; signed license activation/synchronization; role and feature entitlement; API health endpoints; a customer Docker image and EF migration bundle; and feature-specific API families.

Before customer release, execute and archive evidence for:

1. .NET 10 Release restore/build.
2. Complete unit test suite.
3. PostgreSQL integration suite on a newly provisioned disposable database.
4. Full EF migration application and migration-bundle run.
5. Production Docker image build and vulnerability/SBOM review.
6. API contract and authorization tests for each app client, role, branch and entitlement.
7. Customer and provisioner staging deployment with real tenant/client IDs and trusted public keys.
8. HTTPS, CORS, secret-manager and credential-rotation review.
9. Verified backup, off-host retention and a successful restore drill.
10. Logging, metrics, alerting, rate limits, load and recovery testing.
11. Independent security, accounting and payroll review.
12. Operational acceptance for POS printers/cash drawer, Kitchen screens, Token Display kiosk and employee attendance devices.

The current backend workflow failure has previously occurred before runner assignment (GitHub job metadata returned `runner_id=0` and zero steps). That is not evidence of a failing .NET test. The owner must verify Actions billing/budget and runner settings, or run the guarded local validation script in backend PR #76 on an isolated Windows/.NET/PostgreSQL environment. Record the exact tested commit and actual test totals; do not treat an unexecuted job as passed.

## Customer deployment model

Each customer deployment receives its own PostgreSQL database, customer API, staff signing secret, trusted licensing public keys, installation ID, sync secret, HTTPS origin allowlist and deployment secrets. The license-signing private key remains in the separate provisioner/KMS boundary. Customer images must be deployed by signed immutable digest, not a mutable tag.

The customer API readiness endpoint checks database connectivity. A readiness success does not mean all external dependencies (mail, Razorpay, bank, printing, kiosk or Entra provisioner) are ready.

See backend `deployment/README.md`, `docs/staff-authentication.md`, `docs/microsoft-entra-id.md`, `docs/security-baseline.md` and `docs/phase11-production-acceptance.md`.

## Product acceptance rule

A workflow is production-accepted only when its page, typed contract, backend authorization, persistence, audit, idempotency/retry behavior, error/empty/loading states, automated tests and environment/runtime evidence all agree. Do not mark a feature complete because its UI exists or because an unrelated build is green.
