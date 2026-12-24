# RestaurantERP product readiness

**Status:** active engineering product. Customer production deployment is not approved.
**Snapshot date:** 2026-12-24.

This document separates source implementation, automated CI evidence and environment-dependent acceptance. A page or passing build does not prove that a live customer workflow is complete.

## Current integration heads

| Repository | Main commit | Post-merge CI |
|---|---|---|
| Frontend | `3e532202a05169ae912bd19881a513fbcd268768` | [Run 51643320246](https://github.com/kannanambatt0606/ResturantERP-Frontend/actions/runs/51643320246), all eight application jobs passed |
| Backend | `08a5333fe66f7d05c033a4eb64195fda97a1a70a` | [Run 51643051065](https://github.com/kannanambatt0606/RestaurantERP-Backend/actions/runs/51643051065), post-merge verification is running; the exact PR head passed the full workflow described below |

Management advanced sales reporting was delivered in backend PR #85 and frontend PR #40; both are merged. The backend PR check [run 51641497161](https://github.com/kannanambatt0606/RestaurantERP-Backend/actions/runs/51641497161) passed the .NET 10 Release build, 221 unit tests, 117 PostgreSQL integration tests, the production Docker image and EF migration-bundle build, and a clean-database migration application/repeatability test. The smoke test recorded 62 applied EF migrations and a successful repeat run.

The frontend post-merge run checked TypeScript, component size, feature boundaries, application isolation, Vitest and production builds for Management, POS, Waiter, Kitchen, Token Display, Online Ordering, Operations and HRMS. All eight jobs passed.

The backend post-merge run on the merged `main` commit is a fresh verification and must complete successfully before treating that exact main commit's CI as green.

CI did not deploy either application, upgrade a representative existing customer database, exercise real payment or bank providers, or test physical devices.

## Product boundaries

The frontend has eight independent build targets: Management, POS, Waiter, Kitchen, Token Display, Online Ordering, Operations and HRMS. The backend is a .NET 10 modular monolith with separate customer and provisioner deployment roles, PostgreSQL persistence and separate authorization boundaries for customer staff and platform administrators.

Canonical repositories:

- Frontend: https://github.com/kannanambatt0606/ResturantERP-Frontend
- Backend: https://github.com/kannanambatt0606/RestaurantERP-Backend

## Frontend workflow map

| Application | Source-backed pages and workflows | Remaining acceptance |
|---|---|---|
| Management | Organization overview, branch management, identity and users, application licensing, catalogue, dining configuration, inventory list and batch discovery, physical stock counts, reason-coded waste, count/waste history and detail, order/payment lists and read-only detail panels; organization sales totals and branch comparison, daily sales trend, sales by channel, top products, captured payments by method and cancellation totals | Verify the paired APIs against a customer-like database, role and branch grants, subscription lifecycle, business dates and the full organization-admin journey in staging |
| POS | Register and order entry, active orders, cashier sessions, payments, receipts and reprints, discount policies and approvals, refund workflows | Test concurrent registers, cash reconciliation, fiscal receipt rules, real printer and cash-drawer hardware |
| Waiter | Floor and table state, table-side order entry, guest service requests, table transfers and merges, bill splitting and participant settlement | Verify real branch/table/role assignments, physical floor operations and service recovery |
| Kitchen | Ticket board, station and product routing, dispatch, recipe/version controls, waste and production insights | Test live reconnect, alert acknowledgement, high-volume service, kitchen screens and shift operations |
| Token Display | Staff feed, settings, device provisioning, rotation and revocation, anonymous credential-gated kiosk | Install device credentials in secure device storage and test kiosk watchdog, recovery and unattended display hardware |
| Online Ordering | Anonymous menu, cart, checkout, order status and guest service requests | Configure public domains and real provider credentials; test signed webhooks, payment retries, refunds and the full guest journey |
| Operations | Pulse, shifts, procurement, stock, accounts payable, accounting, bank reconciliation, settlements, sales, waste and discount analytics | Test real provider/bank trust material, statements, business dates, accounting reconciliation and representative production-like data |
| HRMS | Dashboard, employees, attendance and security/corrections, leave, manpower, recruitment, shifts, payroll and payouts | Configure live mail, statutory payroll rules and payout providers; test employee self-service and physical attendance devices |

### Management implementation now on main

The Management inventory workspace reads branch-scoped inventory and batch balances. It supports physical stock-count posting, reason-coded waste posting, searchable history and record details.

The Management orders and payments workspaces provide filtering, pagination and read-only detail panels. Order detail includes item snapshots, payment lifecycle summaries and calculated paid/due amounts. Payment detail shows the payment attempt lifecycle without exposing gateway credentials or guest contact details.

Management sales reporting uses the organization sales API. Values remain separated by currency and report dates are converted to explicit UTC windows. The report includes realized order totals, branch comparisons, daily UTC trend, sales by channel, top products with allocated-discount net pre-tax line subtotals, gross captured payments by method, refunds and cancellations. Cancellations and payments are grouped by their event timestamps; pending/rejected discounts and cancelled orders are excluded from realized sales.

Backend authorization remains authoritative. Management APIs require the OrganizationAdmin policy, Management application binding, effective subscription/feature access and enabled branch scope. The UI does not grant permissions.

### Shared frontend shell

The shared shell reads readiness from the backend's anonymous `/health/ready` endpoint. Workspace search lists configured routes only. Do not add generic notifications or activity controls that imply a backend workflow that does not exist.

## Backend release gates

The backend includes customer staff authentication with database-authoritative membership and branch access, a separate Entra-protected provisioner, application/client binding, signed license activation and synchronization, role and feature entitlements, API health endpoints, a customer Docker image and an EF migration bundle.

The exact backend PR head passed 221/221 unit tests, 117/117 PostgreSQL integration tests, the .NET 10 Release build, deployment-script and PowerShell validation, the production Docker image build, and the clean-database EF migration bundle application/repeatability check. The merged backend `main` commit has a fresh post-merge workflow running; see the status table above. The frontend `main` workflow passed all eight application jobs.

The following runtime and operational checks remain open:

1. Run the guarded local validation script against a dedicated disposable PostgreSQL test database in the target deployment environment.
2. Upgrade a representative existing customer database and verify data preservation, indexes, constraints and application compatibility.
3. Deploy the exact frontend and backend `main` commits together to an isolated staging environment.
4. Exercise app-client binding, staff authentication, role grants, branch grants, subscription features and tenant isolation through real HTTP requests.
5. Review the production image, SBOM and dependency vulnerabilities.
6. Verify customer and provisioner tenant/client registration, CORS, HTTPS, secret storage and credential rotation.
7. Run encrypted off-host backup and a successful restore drill.
8. Verify logs, metrics, alerts, rate limits, load and recovery behavior.
9. Complete independent security, accounting and payroll reviews.
10. Test POS printers and drawers, Kitchen screens, Token Display kiosks and attendance devices.
11. Protect both `main` branches. The GitHub branch API reported `protected: false` for the frontend and backend repositories on 2026-12-24. Require pull requests, the backend `build-and-test` check, all eight frontend application checks, and block force pushes and branch deletion.

The historical hosted-runner allocation issue has not appeared in the latest PR workflows. The frontend post-merge workflow is green; the backend post-merge workflow on `08a5333f` is still being verified. Do not report that backend main run as green until it completes.

## Customer deployment model

Each customer deployment has its own PostgreSQL database, customer API, staff signing secret, trusted licensing public keys, installation ID, synchronization secret, HTTPS origin allowlist and deployment secrets. The license-signing private key remains in the separate provisioner and KMS boundary. Deploy customer images by signed immutable digest, not a mutable tag.

The customer API readiness endpoint checks database connectivity. A readiness success does not prove that mail, Razorpay, bank feeds, printing, kiosks or the provisioner are configured.

See backend `deployment/README.md`, `docs/staff-authentication.md`, `docs/microsoft-entra-id.md`, `docs/security-baseline.md` and `docs/phase11-production-acceptance.md`.

## Product acceptance rule

Accept a workflow only when its page, typed contract, backend authorization, persistence, audit trail, idempotency and retry behavior, error/loading/empty states, automated tests and runtime evidence agree.

Do not mark the product production-ready based on source presence or green CI alone.
