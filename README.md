# RestaurantERP Frontend

RestaurantERP is the operating system for independent restaurants and emerging hospitality chains. The platform unites ordering, cashiering, serving at tables, kitchen processes, inventory, procurement, finance and HR into one integrated platform. Every team member performs their duties using a dedicated application, while branch access rights, subscription plans, order status and accounting remain controlled by the backend. A restaurant can start with one branch and add more branches and applications as it grows.

## Product applications

| Application code | Workspace | Primary users | Delivery boundary |
|---|---|---|---|
| `management` | Management Portal | Owners and organization administrators | Independent web build |
| `pos` | Point of Sale | Cashiers and branch managers | Independent web build |
| `waiter` | Waiter Service | Floor and service staff | Independent web build |
| `kitchen` | Kitchen Display | Kitchen and production staff | Independent web build |
| `token-display` | Token Display | Collection counter and guests | Staff workspace plus credential-gated kiosk |
| `online-ordering` | Online Ordering | Customers and guests | Anonymous guest-first storefront |
| `operations` | Operations | Branch managers, inventory and finance teams | Independent web build |
| `hrms` | HRMS | HR, managers, payroll and employees | Separate HR interface and web build |

The application selector is compile-time configured by `VITE_APP_CODE`. The bootstrap loads the selected application entry rather than importing all application routes into one page. HRMS remains its own interface, and Online Ordering does not require a staff login.

## Technology

- React 19, TypeScript 5.9 and Vite 7.
- React Router, TanStack Query/Table, Axios and Zod.
- RestaurantERP-managed staff session, isolated platform-administrator MSAL flow.
- SignalR clients for supported realtime workflows.
- PWA support with a deliberately limited offline shell.
- A shared Plasmorphism visual system. Kitchen and kiosk surfaces use higher contrast and larger type; POS and Waiter prioritize speed and touch; Online Ordering is customer-first.

## Repositories

- Frontend: [kannanambatt0606/ResturantERP-Frontend](https://github.com/kannanambatt0606/ResturantERP-Frontend)
- Backend: [kannanambatt0606/RestaurantERP-Backend](https://github.com/kannanambatt0606/RestaurantERP-Backend)

These are the canonical repositories. Older repository URLs under the previous owner are superseded.

## Local development

Requirements: Node.js 22 and npm.

1. Clone this repository and open its root folder.
2. Install dependencies using the same peer-dependency policy as CI:

```powershell
npm install --legacy-peer-deps
```

3. Copy `.env.example` to `.env.local` and configure the API URL and selected application:

```dotenv
VITE_APP_CODE=management
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

4. Start the Vite server:

```powershell
npm run dev
```

Use `VITE_APP_CODE=pos`, `waiter`, `kitchen`, `token-display`, `online-ordering`, `operations` or `hrms` to run another workspace. Do not put API keys, staff passwords, provider secrets, signing keys or customer secrets in Vite environment variables. Values prefixed with `VITE_` are shipped to the browser.

Platform-administrator sign-in requires its separate provisioner API URL, tenant, client registration and authorized scopes. Do not point the platform-administrator client at a customer API.

## Production deployment

The eight `dist/<application-code>` outputs are separate root-hosted static applications. Use the deployment runbook for HTTPS origins, customer API CORS, reverse-proxy routing, service-worker caching, artifact promotion, rollback and post-deployment acceptance: [Production deployment](docs/PRODUCTION-DEPLOYMENT.md). A sample Nginx SPA configuration is in `deployment/nginx/restauranterp-app.conf`.

The build rejects unsupported `VITE_APP_CODE` values rather than falling back to Management, requires HTTPS for absolute production API URLs and rejects partial platform-administrator configuration. The Entra authority can be omitted because the frontend derives the tenant-specific v2.0 authority from the tenant ID. Same-origin API paths such as `/api/v1` remain supported. Browser build variables are public; provider and database secrets belong only in server-side secret management.

## Validation commands

```powershell
npm run typecheck
npm test
npm run lint
npm run check:component-size
npm run check:feature-boundaries
npm run check:app-isolation
npm run build:all
```

The GitHub Actions workflow runs TypeScript validation, the three source guards, Vitest and an application-specific production build for all eight applications. A successful frontend build does not prove that an environment has a working backend, tenant registration, payment-provider credentials or physical hardware.

## Security and data rules

- RestaurantERP customer staff accounts are authenticated by the customer backend. Entra is reserved for authorized platform administrators on the separate provisioner deployment.
- The browser receives a short-lived staff access token in memory. Refresh uses an application-specific HttpOnly cookie; bearer tokens are not stored in localStorage.
- Customer API calls use the RestaurantERP staff token. Platform-administrator Entra tokens use only the separately configured provisioner API. Public guest API calls use a credential-free HTTP client.
- Organization membership, application subscription, branch access, role and feature entitlement are resolved and enforced by the backend. Frontend route hiding is not authorization.
- Branch discovery is application-specific. Never use the Management-only branch-list endpoint as the selector for POS, Waiter, Kitchen, Token Display, Online Ordering, Operations or HRMS.
- Public Online Ordering remains anonymous. Guest order status requires the order-specific guest token.
- Never invent operational, financial, payroll, attendance or inventory results. Use explicit loading, empty, unavailable and permission-denied states when data is not available.
- Token Display kiosk credentials are entered for the device session and must not be placed in query strings, analytics events or browser logs.

## Product completion status

The repository contains eight isolated application entry points and feature folders. Source implementation is not the same as an accepted production workflow. Some configured modules still use the explicit in-progress fallback rather than a complete page and backend contract. The current map of implemented and pending workflows is maintained in [Product readiness](docs/PRODUCT-READINESS.md).

The production release requires paired frontend/backend deployment, real customer and provisioner configuration, database migrations, payment-provider acceptance, accessibility and hardware testing, and tested backup/restore. Do not mark the product customer-production-ready based on frontend CI alone.
