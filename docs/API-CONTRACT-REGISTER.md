# API Contract Register

This document is the integration control. Never infer a route or DTO from a screen mockup.

## Confirmed references

### Workforce identity
- `GET /api/v1/identity/me`: effective identity, organization/branch grants and permissions.
- `GET /api/v1/me/applications`: current application catalogue/entitlements.

### Catalogue
- `GET /api/v1/catalog/categories`
- `GET /api/v1/catalog/units`
- `GET /api/v1/catalog/tax-profiles`
- `GET /api/v1/catalog/products`
- `GET /api/v1/catalog/products/{productId}`
- Price, product lifecycle, modifier, recipe and variant endpoints are defined in backend `docs/catalog-and-fulfilment.md`.

### Orders and kitchen
- `POST /api/v1/branches/{branchId}/orders`
- `GET /api/v1/orders/{orderId}`
- `POST /api/v1/orders/{orderId}/confirm`
- `POST /api/v1/orders/{orderId}/cancel`
- `POST /api/v1/orders/{orderId}/payments`
- `GET /api/v1/branches/{branchId}/kitchen/tickets`
- `PATCH /api/v1/branches/{branchId}/kitchen/tickets/{ticketId}/status`

### Anonymous customer ordering
- `POST /api/v1/public/branches/{branchId}/orders`
- `POST /api/v1/public/branches/{branchId}/orders/{orderId}/payments`
- Guest order token is required; it is not an Entra staff session.

### Dining configuration
- `/api/v1/branches/{branchId}/dining-areas`
- `/api/v1/branches/{branchId}/dining-tables`
- Exact methods and request contracts: backend `src/RestaurantERP.Api/Dining/DiningEndpoints.cs` and `docs/dining-area-pricing-api.md`.

### HRMS (separate frontend/deployment)
Base path `/api/v1/hrms`. Consult backend `docs/hrms-api.md` for exact routes, role/capability constraints and branch query conventions. HRMS branch discovery is `GET /branches`; most routes require branchId.

## Integration rules
1. Confirm exact endpoint registration in current backend mainline or target PR branch.
2. Confirm HTTP verb, route pattern, request DTO, response DTO, status codes, validation and pagination.
3. Record required app entitlement, capability, organization/branch scope and role.
4. Add Zod response/request schemas where stable and API contract tests.
5. Keep writes idempotent where the backend supports idempotency keys.
6. Display loading, empty, validation, conflict, forbidden, offline and retry states.
7. Do not invent successful results or seed customer data into production flows.

## Backend gaps to surface, not fake
The backend architecture notes explicitly identify some workflows that do not yet have complete APIs, including full management analytics, POS cashier-session/cash-management/receipt/discount workflows, waiter transfer/split-bill, recipe view, separate token-display entitlement gates, and some Operations dashboard/shift APIs. These remain integration blockers until backend APIs are verified and released.
