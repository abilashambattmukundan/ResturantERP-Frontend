# API Contract Register

Do not infer any endpoint, verb or payload from the UI.

## Confirmed backend contracts
- Staff identity: `GET /api/v1/identity/me`; application access: `GET /api/v1/me/applications`.
- Catalog base: `/api/v1/catalog`; see backend `docs/catalog-and-fulfilment.md`.
- Staff orders: `POST /api/v1/branches/{branchId}/orders`, `GET /api/v1/orders/{orderId}`, `POST /api/v1/orders/{orderId}/confirm`, `POST /api/v1/orders/{orderId}/cancel`, `POST /api/v1/orders/{orderId}/payments`.
- Kitchen: `GET /api/v1/branches/{branchId}/kitchen/tickets`, `PATCH /api/v1/branches/{branchId}/kitchen/tickets/{ticketId}/status`.
- Guest ordering: `POST /api/v1/public/branches/{branchId}/orders`, payment route `POST /api/v1/public/branches/{branchId}/orders/{orderId}/payments`; anonymous guest token contract applies.
- Dining areas/tables: `/api/v1/branches/{branchId}/dining-areas`, `/api/v1/branches/{branchId}/dining-tables`; exact methods in backend endpoint mapping and `docs/dining-area-pricing-api.md`.
- HRMS: `/api/v1/hrms`; separate licensed interface; exact routes in backend `docs/hrms-api.md`.

## Authorization constraints
Staff tokens are Microsoft Entra access tokens. Organization membership, roles and branch grants are database-resolved using tenant/object identity. Do not use client-provided organization IDs, email or token roles as authorization truth. Public guest ordering is outside staff auth. HRMS branch-specific requests include branchId except branch discovery.

## Known backend API gaps from architecture documentation
The backend architecture document identifies incomplete workflows for management analytics, POS cashier sessions/cash management/receipts/discounts, waiter table transfer/split bill, kitchen recipe view, separate token-display entitlement gates, and operations dashboard/shift APIs. Keep them blocked rather than simulating successful operations.

## Feature integration checklist
For every feature record endpoint, verb, path/query/body DTO, response DTO, validation/error codes, role, app entitlement/capability, organization and branch scope, pagination, idempotency and realtime event contract. Add contract tests plus loading/empty/error/forbidden/offline states before marking integrated.
