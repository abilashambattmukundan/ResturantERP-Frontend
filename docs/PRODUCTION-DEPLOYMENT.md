# RestaurantERP Frontend Production Deployment

**Deployment unit:** one independently built application per production origin.  
**Backend:** the dedicated customer API and PostgreSQL database deployed for that customer.  
**Status:** deployment runbook; it does not claim any customer environment has been provisioned.

## 1. Deployment topology

Build and host each application as a separate static site at the root of its own HTTPS origin. Example hostnames (replace with domains controlled by the operator):

| Application | Build code | Example origin |
|---|---|---|
| Management | `management` | `https://manage.example.com` |
| POS | `pos` | `https://pos.example.com` |
| Waiter | `waiter` | `https://waiter.example.com` |
| Kitchen | `kitchen` | `https://kitchen.example.com` |
| Token Display | `token-display` | `https://tokens.example.com` |
| Online Ordering | `online-ordering` | `https://order.example.com` |
| Operations | `operations` | `https://operations.example.com` |
| HRMS | `hrms` | `https://people.example.com` |

The example hostnames are not reserved domains or existing deployments. Use hostnames, TLS certificates and origins belonging to the customer.

The current Vite configuration emits root-relative assets and the PWA service worker uses `/` scope. Deploy each `dist/<application-code>` directory at the root of its own origin. Do not mount an app at an arbitrary nested path such as `/pos/` without implementing and testing a matching Vite `base`, router basename, PWA scope and service-worker navigation fallback.

The eight origins may use a shared customer API origin, for example `https://api.example.com/api/v1`, or a same-origin reverse proxy path such as `/api/v1`. Configure the API CORS allowlist with the exact HTTPS application origins.

## 2. Build configuration

Build-time Vite variables are public browser values. Never put database passwords, Razorpay secrets, staff signing keys, license signing keys, token-display device keys, SMTP credentials, installation bootstrap tokens or provider credentials in `VITE_*` variables.

Required customer-app setting:

- `VITE_API_BASE_URL`: the customer API base ending in `/api/v1`, or a same-origin path such as `/api/v1`.

Application selector:

- `VITE_APP_CODE`: one of `management`, `pos`, `waiter`, `kitchen`, `token-display`, `online-ordering`, `operations`, `hrms`.

Optional platform-administrator settings (Management/provisioner operators only):

- `VITE_PLATFORM_ADMIN_API_BASE_URL`
- `VITE_PLATFORM_ADMIN_ENTRA_TENANT_ID`
- `VITE_PLATFORM_ADMIN_ENTRA_CLIENT_ID`
- `VITE_PLATFORM_ADMIN_ENTRA_AUTHORITY`
- `VITE_ENTRA_ADMIN_SCOPES`

Configure the provisioner API URL, Entra tenant, client ID and scopes together or leave those four values empty. The authority override is optional; when blank, the frontend derives the tenant-specific v2.0 authority from the tenant ID. The administrator token is sent only to the separate provisioner API; it is never used for customer staff API calls. Entra is not the customer staff sign-in system.

Optional public Online Ordering settings:

- `VITE_PUBLIC_BRANCH_ID`: only where the deployment intentionally fixes the storefront to one public branch.
- `VITE_PUBLIC_GUEST_SERVICE_URL`: a full public guest-service URL only where that navigation is enabled.

Example environment for a customer API:

```dotenv
VITE_API_BASE_URL=https://api.example.com/api/v1
```

For same-origin reverse proxy:

```dotenv
VITE_API_BASE_URL=/api/v1
```

Absolute production API URLs must use HTTPS. The build now fails for unsupported application codes, partial provisioner settings and insecure absolute production API URLs.

## 3. Build the eight static artifacts

Use Node.js 22. Install dependencies using the same compatibility policy used by CI:

```bash
npm install --legacy-peer-deps --no-audit --no-fund
npm run typecheck
npm test
npm run check:component-size
npm run check:feature-boundaries
npm run check:app-isolation
npm run build:all
```

The resulting folders are:

```text
dist/
  management/
  pos/
  waiter/
  kitchen/
  token-display/
  online-ordering/
  operations/
  hrms/
```

Each folder is a complete static site and must be deployed as a separate origin/root. The build commands set `VITE_APP_CODE` for each target. Set the shared API and any required provisioner/public settings before running the build. Do not rebuild artifacts with different configuration after signing or promoting them; build once per environment configuration and record the exact source commit and artifact checksum.

For a single application build:

```bash
VITE_API_BASE_URL=https://api.example.com/api/v1 npm run build:pos
```

On Windows PowerShell:

```powershell
$env:VITE_API_BASE_URL = "https://api.example.com/api/v1"
npm run build:pos
```

## 4. Static hosting

A reference Nginx server block is provided at `deployment/nginx/restauranterp-app.conf`. It assumes TLS termination at an ingress/load balancer in front of Nginx and one app artifact copied to `/usr/share/nginx/html`.

Required behaviors:

- Serve `index.html` with no-cache/no-store so releases can update.
- Serve the service worker with no-store so clients can observe a new worker promptly.
- Serve hashed `/assets/` files with long-lived immutable caching.
- Support React Router deep links with `try_files ... /index.html`.
- Return 404 for missing static assets instead of rewriting them to the SPA shell.
- Send security headers; set HSTS at the HTTPS ingress after verifying every subdomain is HTTPS-only.

Do not cache customer API responses in the static host or service worker. The current PWA has no Workbox runtime API caching rule. The app shell is available offline, and POS additionally supports encrypted local order capture plus optional cash-received recording for an already authenticated user and authorized branch. POS drafts remain local and unconfirmed until the app reconnects and synchronizes with the API; card/UPI provider payment, stock reservation or mutation, Waiter orders, online ordering, attendance and payroll require a secure online connection. Reconnect synchronization runs while POS is open; browser Background Sync is not implemented. See OFFLINE-POS-OPERATIONS.md for storage, idempotency and conflict boundaries.

## 5. Customer API and identity configuration

On the backend deployment, configure:

- The customer API URL and customer-specific PostgreSQL database.
- Exact HTTPS `Cors:AllowedOrigins` entries for every deployed application origin.
- `Authentication:StaffSigningKey`, issuer and audience with high-entropy protected values.
- Installation ID, license-sync secret and trusted license verification public keys.
- The correct deployment role, database runtime/migration identities and EF migration bundle.
- Application subscription and branch-role entitlements.
- Email delivery and any payment/provider integration required by the customer workflow.

The API authenticates customer employees using RestaurantERP-managed staff accounts and HttpOnly application-specific refresh cookies. Entra is reserved for authorized platform administrators on the separate provisioner deployment. Do not copy provisioner secrets to the customer or frontend host.

## 6. Release and rollback

For each release, record:

1. Git commit SHA and PR merge commit.
2. CI run ID and all eight application build results.
3. Artifact checksums for each `dist/<application-code>` folder.
4. The exact public build configuration used (record URLs and app code; never record secret values).
5. Backend immutable image digest and migration-bundle version.
6. Database migration outcome and backup reference.
7. Staging smoke-test results for sign-in, app/branch access, guest ordering where enabled, readiness, deep links and PWA update.

Promote the same tested artifact to production only when the matching backend release and database migrations are available. Keep the previous artifact and backend image digest available for rollback. A frontend rollback does not reverse database migrations; backend rollback must follow the backend's migration/rollback runbook.

## 7. Post-deployment acceptance

From each real HTTPS origin:

- Open the root URL and reload a deep link such as `/modules/branches`.
- Confirm the readiness indicator follows the real `/health/ready` API response.
- Sign in with a real staff test account and verify app-specific branch list and role permissions.
- Confirm a POS user cannot reach Waiter, Operations or HRMS APIs by changing browser state or calling routes directly.
- Verify anonymous Online Ordering does not send staff credentials and requires a guest order token for order status.
- Verify Token Display device credentials are never present in URLs, local storage, analytics or logs.
- Install and update the PWA; verify the POS-only encrypted offline order queue, cash-only receipt capture, idempotent reconnect synchronization and operator-review conflicts. Other transactional modules remain online-only.
- Test keyboard-only navigation and screen-reader labels on every deployed application.
- Exercise the actual printer, cash drawer, kitchen display, unattended token kiosk and attendance devices required by the customer.

A successful static build is not production acceptance. Do not declare a customer deployment live until runtime, security, database, payment, accessibility and hardware acceptance evidence is recorded.


## Offline POS, voice and hourly analytics

See OFFLINE-POS-OPERATIONS.md for the encrypted local queue, cash-only limitation, retry/conflict behavior and staging checks. Offline order capture is not offline card/UPI settlement, stock mutation, attendance or payroll.

Product spoken aliases are maintained in Management and consumed by Waiter and Kitchen. Speech recognition depends on browser/device locale support; review and Kitchen confirmation remain mandatory. Management sales reports expose branch-local hourly activity and busiest/quietest hour flags per currency. See the backend voice-menu-aliases-and-hourly-sales.md runbook for data rules.
