# RestaurantERP Frontend

Eight independently deliverable hospitality web applications in one React + TypeScript workspace, plus a separately deployable Flutter employee mobile app.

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
Web: React, TypeScript, Vite, React Router, TanStack Query/Table, Zod, Axios, Tailwind-compatible design tokens and PWA. Employee mobile: Flutter, Riverpod, Dio, Flutter AppAuth, secure storage, SQLCipher offline outbox, camera QR scanning and geolocation.

## Visual direction
Plasmorphism: deep-space surfaces, layered glass, luminous plasma gradients, subtle ambient movement and deliberate motion. Respect reduced-motion preferences. Kitchen and Token Display use high-contrast display layouts; Online Ordering uses a customer storefront; HRMS remains visually and operationally separate.

## Backend contract
Backend: [RestaurantERP-Backend](https://github.com/abilashambattmukundan/RestaurantERP-Backend)

The API base path is `/api/v1`. Staff authentication uses Microsoft Entra access tokens. The API resolves the authenticated tenant/object identity to an active RestaurantERP membership; authorization must never trust client-supplied organization IDs, email addresses or Entra role claims.

### Commercial application access
The backend's eight-application entitlement and operational contracts are integrated into `main` through [backend PR #59](https://github.com/abilashambattmukundan/RestaurantERP-Backend/pull/59) (merge commit `63b06d9`). The frontend integration is tracked in [frontend PR #14](https://github.com/abilashambattmukundan/ResturantERP-Frontend/pull/14). Deploy the paired frontend/backend versions together; a successful build alone is not production acceptance:

- `GET /api/v1/identity/me` — authenticated staff identity and effective permissions.
- `GET /api/v1/me/applications` — active application subscriptions, feature entitlements and branch access summary.
- `GET /api/v1/applications/{applicationCode}/branches` — active branches and app-specific role/features for the current user.
- `GET /api/v1/organizations/current/license` — signed installation/deployment license; this is not the commercial subscription source.
- `GET /api/v1/applications/catalog` — application catalogue.

Application-specific branch discovery is required. The legacy `GET /api/v1/branches/` route is Management-licensed and must not be used as the branch selector for POS, Waiter, Kitchen, Token Display, Online Ordering, Operations or HRMS.

### Operational APIs
Backend `main` exposes the route groups for:
- `GET /api/v1/branches/{branchId}/operations/menu?channel=DineIn|Takeaway|Delivery` — role- and entitlement-checked staff menu.
- `GET /api/v1/public/branches/{branchId}/menu` and `GET /api/v1/public/branches/{branchId}/orders/{orderId}/status` — guest-safe public reads.
- `GET /api/v1/branches/{branchId}/token-display/active-orders` — Token Display entitlement and role protected queue.

Other implemented API families include catalog, orders, kitchen, dining, inventory, procurement, accounting and HRMS. Exact methods and DTOs must be taken from the backend endpoint mappings and API docs, not inferred from UI code.

## Employee mobile app

The Flutter employee client lives in `mobile/restaurant_erp_employee`. It includes Entra authorization-code/PKCE sign-in, refresh-token handling and OIDC end-session logout; branch-scoped attendance, correction requests and self-service; encrypted offline attendance outbox; QR challenge/kiosk security; and six-digit PIN enrollment/verification.

Build with deployment-specific values supplied at build time. Do not commit real tenant IDs, client IDs, API URLs or scopes:
```sh
flutter build apk --release \
  --dart-define=RESTAURANT_ERP_API_BASE_URL=https://api.example.com \
  --dart-define=AUTH_ISSUER=https://login.microsoftonline.com/<tenant-id>/v2.0 \
  --dart-define=AUTH_CLIENT_ID=<mobile-client-id> \
  --dart-define=AUTH_REDIRECT_URL=com.restaurant.erp.employee:/oauthredirect \
  --dart-define=AUTH_API_SCOPE=api://<api-client-id>/access_as_user
```
Register the matching redirect and post-logout redirect URI with Entra. Android and iOS native redirect schemes must match `AUTH_REDIRECT_URL`.

## Security rules
- No secrets in frontend source or committed `.env` files.
- Keep staff access tokens in memory where possible; never persist bearer tokens in localStorage.
- Keep anonymous guest routes separate from staff-authenticated routes. Guests do not need to sign in.
- UI permissions improve navigation only; backend authorization is authoritative.
- Use idempotency keys for retryable mutations where required by the backend.
- Never display fabricated operational, financial, payroll or inventory metrics as real data.
- Every independently deployed app must use its own Entra client registration and API base configuration.

## Delivery status
Backend PR #59 is merged to `main` and its post-merge API, unit, PostgreSQL integration, Docker image and EF migration-bundle checks passed. The frontend PR #14 carries the web and Flutter integration; its eight web-module checks are validated independently from Android/iOS native builds. Use the PR's current GitHub Actions checks as the source of truth. Live Entra tenant registration, production API configuration, real-device camera/location acceptance, store signing, payment-provider credentials, deployment and operational load/security reviews remain environment-dependent release gates.
