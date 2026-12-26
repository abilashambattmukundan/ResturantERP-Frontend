# RestaurantERP product readiness

**Status:** active engineering product. Customer production deployment is not approved.
**Snapshot date:** 2026-12-27.

This document separates source implementation, automated CI evidence and environment-dependent acceptance. A page or passing build does not prove that a live customer workflow is complete.

## Current integration heads

| Repository | Main commit | CI evidence |
|---|---|---|
| Frontend | `56f9a3b514287df7677602a993161053933cf6f3` | [Post-merge run 51993065075](https://github.com/kannanambatt0606/ResturantERP-Frontend/actions/runs/51993065075) passed all eight application matrix jobs plus offline POS Chromium acceptance |
| Backend | `844157260b28557816d75a95387b7f27eba5471c` | [Post-merge run 51980995836](https://github.com/kannanambatt0606/RestaurantERP-Backend/actions/runs/51980995836) passed the .NET, PostgreSQL, Docker/EF bundle and clean/upgrade migration validation suite |

Management advanced sales reporting was delivered in backend PR #85 and frontend PR #40; both are merged. The frontend cancellation safety correction was merged in PR #44. Frontend route-wiring PR #57 is also merged; it connects the existing feature pages for all configured staff modules and adds exhaustive route-registry coverage. The current frontend post-merge CI [run #51993065075](https://github.com/kannanambatt0606/ResturantERP-Frontend/actions/runs/51993065075) passed all nine jobs.

Backend recurring entitlement projection and signed customer synchronization were merged in PR #92. Its exact-head CI run [#51664765746](https://github.com/kannanambatt0606/RestaurantERP-Backend/actions/runs/51664765746) passed the .NET 10 Release build, 250 unit tests, PostgreSQL integration tests, deployment shell/PowerShell validation, production Docker image and EF migration-bundle build, clean-database migration application/repeatability, and a previous-release schema upgrade with representative data, data/index preservation and repeatability.

Both current `main` post-merge workflows are green: frontend [run #51993065075](https://github.com/kannanambatt0606/ResturantERP-Frontend/actions/runs/51993065075) and backend [run #51980995836](https://github.com/kannanambatt0606/RestaurantERP-Backend/actions/runs/51980995836).

CI validated an isolated previous-release schema upgrade, not a customer's deployed database. Neither repository CI deploys the customer/provisioner pair, validates live payment/bank accounts, or tests physical restaurant hardware.

## Product boundaries

The frontend has eight independent build targets: Management, POS, Waiter, Kitchen, Token Display, Online Ordering, Operations and HRMS. Frontend PR #57 is merged and wires every configured staff-app module route to an implemented feature page; an exhaustive route-registry test protects the mapping. Kitchen queue/history/station entries intentionally share the unified Kitchen board, and the POS payment entry uses the active-orders workspace in payment view. The backend is a .NET 10 modular monolith with separate customer and provisioner deployment roles, PostgreSQL persistence and separate authorization boundaries for customer staff and platform administrators.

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

The recurring subscription source implementation now includes provisioner plan/contract/provider-event/charge records and verified charge projection, plus customer-side signed purchase authorization, purchase context/bundle/contract/cancel/checkout-verification routes and the Management recurring checkout/history UI. Branch-roster delivery from customer to provisioner uses a separate transactional outbox and acknowledgement. **Signed commercial subscription snapshot delivery from provisioner to customer is still operator-invoked**; an outbox-backed acknowledgement/retry/dead-letter delivery service remains open. Only verified recurring charges advance paid-through time. Mandate authentication, activation, failed charges, pause and pending events do not grant a new paid period. Scheduled cycle-end cancellation preserves an already-paid period; immediate provider-confirmed cancellation can revoke access.

Backend main post-merge CI [run #51980995836](https://github.com/kannanambatt0606/RestaurantERP-Backend/actions/runs/51980995836) passed the API build/test job, PostgreSQL integration suite, Docker/EF migration bundle, clean-schema migration application/repeatability and previous-release schema upgrade/data/index/repeatability checks. This does not establish the customer/provisioner runtime deployment or real Razorpay acceptance.

The following runtime and operational checks remain open:

1. Deploy the exact frontend and backend `main` commits together to an isolated staging environment and run the guarded validation suite against that deployment.
2. Exercise customer staff authentication, app-client binding, role/branch grants, application subscription features and tenant isolation through real HTTP requests.
3. Validate the implemented customer-to-provisioner purchase handoff in separately deployed staging: enrolled customer signing key, short-lived single-use authorization, bundle/branch/roster binding and replay rejection.
4. Run browser acceptance for the existing Management recurring checkout, server-side callback verification, contract history, paid-through status and end-of-cycle cancellation UI.
5. Implement outbox-backed signed commercial subscription snapshot delivery with customer acknowledgement, bounded retries, delivery checkpointing and dead-letter visibility. This remains operator-invoked; it is separate from the customer-to-provisioner branch-roster outbox.
6. Validate customer branch-roster synchronization and signed entitlement snapshot application using separate customer/provisioner PostgreSQL databases, including initial bootstrap, branch create/update/deactivate, quota enforcement and recovery.
7. Test Razorpay test-mode mandates, recurring charges, signature validation, retries, halt/recovery, pause/resume and immediate/end-of-cycle cancellation. Validate production merchant eligibility, webhook setup and provider invoice evidence.
8. Review the production image, SBOM and dependency vulnerabilities.
9. Verify customer and provisioner tenant/client registration, CORS, HTTPS, secret storage and credential rotation.
10. Run encrypted off-host backup, a successful restore drill, logs/metrics/alerts, rate limits, load and recovery checks.
11. Complete independent security, accounting and payroll reviews, and test POS printers/drawers, Kitchen screens, Token Display kiosks and attendance devices.
12. Protect both `main` branches. The GitHub branch API reported `protected: false` for both repositories on 2026-12-24. Require pull requests and the backend `build-and-test` plus all eight frontend application checks; block force pushes and branch deletion.

The historical hosted-runner allocation issue has not appeared in the latest successful frontend and backend PR validation runs.

## Customer deployment model

Each customer deployment has its own PostgreSQL database, customer API, staff signing secret, trusted licensing public keys, installation ID, synchronization secret, HTTPS origin allowlist and deployment secrets. The license-signing private key remains in the separate provisioner and KMS boundary. Deploy customer images by signed immutable digest, not a mutable tag.

The customer API readiness endpoint checks database connectivity. A readiness success does not prove that mail, Razorpay, bank feeds, printing, kiosks or the provisioner are configured.

See backend `deployment/README.md`, `docs/staff-authentication.md`, `docs/microsoft-entra-id.md`, `docs/security-baseline.md` and `docs/phase11-production-acceptance.md`.

## Product acceptance rule

Accept a workflow only when its page, typed contract, backend authorization, persistence, audit trail, idempotency and retry behavior, error/loading/empty states, automated tests and runtime evidence agree.

Do not mark the product production-ready based on source presence or green CI alone.
