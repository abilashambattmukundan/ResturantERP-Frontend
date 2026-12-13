# RestaurantERP Frontend

Eight independently deliverable hospitality applications in one React + TypeScript workspace.

## Applications

| Code | Application | Deployment boundary |
|---|---|---|
| `management` | Management Portal | Independent |
| `pos` | POS / Cashier | Independent |
| `waiter` | Waiter | Independent |
| `kitchen` | Kitchen Display | Independent |
| `token-display` | Token Display | Independent |
| `online-ordering` | Online Ordering | Independent, guest-first |
| `operations` | Operations | Independent |
| `hrms` | HRMS | Separate HR interface and deployment |

## Stack
React, TypeScript, Vite, React Router, TanStack Query/Table, Zod, Axios, Tailwind-compatible design tokens, PWA and app-specific build configuration.

## Visual direction
Plasmorphism: deep-space surfaces, layered glass, luminous plasma gradients, subtle ambient movement, orbit animations and deliberate motion. Respect reduced-motion preferences. Kitchen and Token Display use high-contrast display layouts; Online Ordering uses a customer storefront; HRMS remains visually and operationally separate.

## Backend contract
Backend: [RestaurantERP-Backend](https://github.com/abilashambattmukundan/RestaurantERP-Backend)

The API base path is `/api/v1`. Staff authentication uses Microsoft Entra access tokens and database-backed membership keyed by tenant/object ID. Organization context is resolved server-side. Never trust client-supplied organization IDs, role claims or emails for authorization. Guest online ordering is anonymous and uses the guest order token contract.

Verified API references currently include:
- `GET /api/v1/identity/me` — effective staff identity and permissions.
- `GET /api/v1/me/applications` — licensed application access.
- `/api/v1/catalog` — catalog, prices, assortment and tax profiles.
- `/api/v1/branches/{branchId}/orders`, `/api/v1/orders/{orderId}` — staff order workflow.
- `/api/v1/branches/{branchId}/kitchen/tickets` — kitchen queue and state transitions.
- `/api/v1/public/branches/{branchId}/orders` — anonymous online ordering.
- `/api/v1/branches/{branchId}/dining-areas` and `dining-tables` — branch dining setup and table-specific menu pricing.
- `/api/v1/hrms` — separately licensed HRMS APIs; all branch scoped except branch discovery.

Important: Do not invent endpoints. Before implementing each feature, inspect the backend endpoint mapping and API documentation, record the exact request/response schema, authorization and entitlement, then add contract tests. If a required backend capability is missing, track it as a blocker rather than simulating success.

## Build configuration
Each app is selected by `VITE_APP_CODE`. Each app should be built and deployed independently, with independent Entra client binding, app URL, environment and CI deployment target.

## Security rules
- No secrets in frontend source or `.env` committed to Git.
- Access tokens kept in memory where possible; do not persist bearer tokens in localStorage.
- Public guest routes remain separate from staff-authenticated route groups.
- Apply permission checks for navigation and UI affordances, but treat backend authorization as authoritative.
- Use idempotency keys for retried mutations where the backend contract requires them.
- Never display fabricated operational, financial, payroll or inventory metrics as real data.

## Delivery approach
Feature branches and PRs only. Commit completed, validated increments. Keep PRs unmerged until all eight applications, backend integrations, security checks, responsive audits, and production CI gates are complete.
