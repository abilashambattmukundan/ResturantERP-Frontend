# Web authentication policy

## Identity boundary

- Restaurant owners, organization administrators, branch managers and all restaurant employees authenticate with RestaurantERP-managed accounts.
- Microsoft Entra ID is reserved for authorized RestaurantERP platform administrators.
- A restaurant organization administrator is still a restaurant user and must not use the platform Entra login.
- Public customer online ordering remains anonymous and must not invoke either authentication flow.

## Restaurant staff session

The web application uses the following API contract:

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/auth/staff/login` | Verify the restaurant user's email/password and requested application code; return a short-lived application-bound access token and set an HttpOnly refresh cookie. |
| POST | `/api/v1/auth/staff/refresh` | Rotate the refresh cookie and return a new short-lived access token. |
| POST | `/api/v1/auth/staff/logout` | Revoke the refresh session and clear its cookie. |
| POST | `/api/v1/auth/staff/password/forgot` | Start password recovery; always return a generic response to prevent account enumeration. |
| POST | `/api/v1/auth/staff/password/reset` | Consume a one-time reset token and set a new password. |
| GET | `/api/v1/identity/me` | Return the effective RestaurantERP user, organization, role, branch grants and permissions. |

The access token is held in JavaScript memory only. It is not written to localStorage, sessionStorage, IndexedDB or the service-worker cache. The refresh token must be stored only in a server-issued HttpOnly, Secure, SameSite cookie. The browser sends that cookie only to the configured API origin. Access-token refresh is single-flight and a failed refresh clears the in-memory session.

The backend requires an exact configured Origin and `X-Requested-With: RestaurantERP` on staff login, refresh, logout and password-recovery requests. It rotates refresh tokens on every use, persists only token hashes, detects reuse, revokes the token family and audits login, logout, reset and suspicious events. Each access token is bound to the selected RestaurantERP application code. Password reset responses must not disclose whether an email exists.

## Platform administrator session

Entra configuration is intentionally separate from the old staff Entra variables:

- `VITE_PLATFORM_ADMIN_ENTRA_TENANT_ID`
- `VITE_PLATFORM_ADMIN_ENTRA_CLIENT_ID`
- `VITE_PLATFORM_ADMIN_ENTRA_AUTHORITY`
- `VITE_ENTRA_ADMIN_SCOPES`
- `VITE_PLATFORM_ADMIN_API_BASE_URL`

Entra access tokens are acquired only by the dedicated `platformAdminApi` client and sent only to the platform API, including `GET /api/v1/platform/identity/me`. The platform API must validate tenant, issuer, audience, v2 token version, approved calling client and the platform administrator role. Restaurant API calls use a different Axios client that can attach only a RestaurantERP-issued staff token.

A cached Entra account is never silently selected on a shared restaurant workstation. Switching from a staff account to platform administration first revokes the RestaurantERP refresh session; if revocation fails, the Entra flow is blocked.

## Application authorization

A successful login is not sufficient for application access. Restaurant routes require a RestaurantERP identity from `/identity/me`, an active membership, an effective subscription for the current application, and server-enforced branch permissions. The frontend checks these values for navigation and usability; backend authorization remains authoritative.

## Deployment note

For cross-origin web/API deployments, the API must allow the exact web origin with credentials. The refresh cookie must be Secure and HttpOnly, use a deliberate SameSite policy, `Path=/` and no Domain attribute (the HTTPS cookie uses the `__Host-` prefix). Do not use wildcard CORS origins with credentials. HTTPS is mandatory outside local development.

## Public sandbox demo access

A deployment may expose a small role picker on the staff sign-in page using:

- `VITE_DEMO_ACCESS_ENABLED=true`
- `VITE_DEMO_ACCOUNTS_JSON=[...]`

The JSON value is compiled into browser assets and is therefore public. It is a credential-sharing convenience, not a secret store or an authentication bypass. Configure it only on a dedicated, isolated demo deployment with synthetic data and disposable, least-privilege users. Never include OrganizationAdmin, Platform Administrator, payroll approver, finance approver, or any account that can access real customer information. Do not enable it on production. Leave `VITE_DEMO_ACCESS_ENABLED=false` for all normal deployments.

Example shape (replace the placeholder password with a disposable account password created for the sandbox):

```json
[
  {
    "label": "Cashier workspace",
    "role": "Cashier",
    "email": "demo-cashier@example.test",
    "password": "REPLACE_WITH_SANDBOX_PASSWORD",
    "description": "Explore the point-of-sale workflow."
  }
]
```

The role picker only fills the normal staff email/password form. Authentication still calls `POST /api/v1/auth/staff/login` with the current application code and all backend subscription, identity and branch permissions remain enforced. Seed accounts through the backend's controlled demo-account provisioning process; use the generated credentials from its private local credentials file and transfer only disposable sandbox credentials into the isolated demo deployment configuration. Never commit the generated file or actual passwords.
