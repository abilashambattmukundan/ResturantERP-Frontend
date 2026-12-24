# RestaurantERP product readiness

**Status:** active engineering product. Customer production deployment is not approved.
**Snapshot date:** 2026-12-24.

This document separates source implementation, automated CI evidence and environment-dependent acceptance. A page or passing build does not prove that a live customer workflow is complete.

## Current integration heads

| Repository | Main commit | Post-merge CI |
|---|---|---|
| Frontend | `d30db0ec649a88ad46ce234dfe6cb1922d80c205` | [Run 51636237066](https://github.com/kannanambatt0606/ResturantERP-Frontend/actions/runs/51636237066), all eight application jobs passed |
| Backend | `8abff82f6e87b58b993d72b7bda84a1e816b72f3` | [Run 51636152484](https://github.com/kannanambatt0606/RestaurantERP-Backend/actions/runs/51636152484), Release build and test job passed |

The frontend and backend repositories had no open pull requests at this snapshot.

The frontend run checked TypeScript, component size, feature boundaries, application isolation, Vitest and the production build for Management, POS, Waiter, Kitchen, Token Display, Online Ordering, Operations and HRMS.

The backend run passed 221 unit tests and 117 PostgreSQL integration tests. It also passed deployment scripts, PowerShell parsing, the .NET 10 Release build, and the production Docker image build with its EF migration bundle.

CI did not deploy either application, apply migrations to a customer database, exercise real payment or bank providers, or test physical devices.

## Product boundaries

The frontend has eight independent build targets: Management, POS, Waiter, Kitchen, Token Display, Online Ordering, Operations and HRMS. The backend is a .NET 10 modular monolith with separate customer and provisioner deployment roles, PostgreSQL persistence and separate authorization boundaries for customer staff and platform administrators.

Canonical repositories:

- Frontend: https://github.com/kannanambatt0606/ResturantERP-Frontend
- Backend: https://github.com/kannanambatt0606/RestaurantERP-Backend

## Frontend workflow map

| Application | Source-backed pages and workflows | Remaining acceptance |
|---|---|---|
| Management | Organization overview, branch management, identity and users, application licensing, catalogue, dining configuration, organization sales report, inventory list and batch discovery, physical stock counts, reason-coded waste, count/waste history and detail, order/payment lists and read-only detail panels | Verify the paired APIs against a customer-like database, role and branch grants, subscription lifecycle, business dates and the full organization-admin journey in staging |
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

Management sales reporting uses the organization sales API. Values remain separated by currency, and report dates are converted to UTC windows.

Backend authorization remains authoritative. Management APIs require the OrganizationAdmin policy, Management application binding, effective subscription/feature access and enabled branch scope. The UI does not grant permissions.

### Shared frontend shell

The shared shell reads readiness from the backend's anonymous `/health/ready` endpoint. Workspace search lists configured routes only. Do not add generic notifications or activity controls that imply a backend workflow that does not exist.

## Backend release gates

The backend includes customer staff authentication with database-authoritative membership and branch access, a separate Entra-protected provisioner, application/client binding, signed license activation and synchronization, role and feature entitlements, API health endpoints, a customer Docker image and an EF migration bundle.

The current post-merge CI run passed 221/221 unit tests and 117/117 PostgreSQL integration tests on the exact backend `main` commit listed above. Deployment-script validation, PowerShell parsing, the Release build and the Docker/EF migration-bundle build also passed.

The following runtime checks remain open:

1. Run the guarded local validation script against a dedicated disposable PostgreSQL test database.
2. Apply the EF migration bundle to a clean database.
3. Upgrade a representative existing database and verify data and indexes.
4. Deploy the exact frontend and backend commits together to an isolated staging environment.
5. Exercise app-client binding, staff authentication, role grants, branch grants, subscription features and tenant isolation through real HTTP requests.
6. Review the production image, SBOM and dependency vulnerabilities.
7. Verify customer and provisioner tenant/client registration, CORS, HTTPS, secret storage and credential rotation.
8. Run encrypted off-host backup and a successful restore drill.
9. Verify logs, metrics, alerts, rate limits, load and recovery behavior.
10. Complete independent security, accounting and payroll reviews.
11. Test POS printers and drawers, Kitchen screens, Token Display kiosks and attendance devices.
12. Protect both `main` branches. The GitHub branch API reported `protected: false` for the frontend and backend repositories on 2026-12-24. Require pull requests, the backend `build-and-test` check, all eight frontend application checks, and block force pushes and branch deletion.

The historical hosted-runner allocation issue is not present in the latest main-branch run. Both post-merge workflows completed successfully. Do not use old runner failures as current release status.

## Customer deployment model

Each customer deployment has its own PostgreSQL database, customer API, staff signing secret, trusted licensing public keys, installation ID, synchronization secret, HTTPS origin allowlist and deployment secrets. The license-signing private key remains in the separate provisioner and KMS boundary. Deploy customer images by signed immutable digest, not a mutable tag.

The customer API readiness endpoint checks database connectivity. A readiness success does not prove that mail, Razorpay, bank feeds, printing, kiosks or the provisioner are configured.

See backend `deployment/README.md`, `docs/staff-authentication.md`, `docs/microsoft-entra-id.md`, `docs/security-baseline.md` and `docs/phase11-production-acceptance.md`.

## Product acceptance rule

Accept a workflow only when its page, typed contract, backend authorization, persistence, audit trail, idempotency and retry behavior, error/loading/empty states, automated tests and runtime evidence agree.

Do not mark the product production-ready based on source presence or green CI alone.
