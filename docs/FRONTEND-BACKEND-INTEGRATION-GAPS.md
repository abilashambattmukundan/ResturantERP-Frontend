# Frontend ↔ Backend integration audit

**Audit baseline:** backend `main` at `830c29cf41823828a43e0494e73e5bad468c547a`; frontend `feat/frontend-foundation` at the audit commit's parent. This is a source-contract audit, not a staging test.

## Confirmed implemented backend contracts

The backend `Program.cs`, `HrmsEndpointExtensions.cs`, and `DiningEndpoints.cs` map these groups:

- Identity: `GET /api/v1/identity/me`; user membership list/create/status/role/branch grants under `/api/v1/identity/users`.
- Organization and branch: `/api/v1/organizations/current`, `/api/v1/organizations/current/license`, `/api/v1/branches`.
- Catalog: categories, units, tax profiles, products, variants, modifier groups, prices, branch assortment and batches under `/api/v1/catalog`.
- Dining: dining areas, area prices, tables and QR resolution under `/api/v1/branches/{branchId}/dining-areas` and `dining-tables`.
- Staff orders: create under `/branches/{branchId}/orders`; read/confirm/cancel/pay under `/orders/{orderId}`.
- Guest ordering: anonymous create and payment under `/public/branches/{branchId}/orders`.
- Kitchen: tickets and ticket status under `/branches/{branchId}/kitchen/tickets`.
- Inventory: balances, adjustments, transfers, counts and waste under `/branches/{branchId}/inventory`.
- Procurement: suppliers and purchase orders/receipts under `/procurement` and `/branches/{branchId}/procurement`.
- Accounts payable and accounting: documented branch-scoped APIs; bank reconciliation and payment settlement endpoints are mapped in the API host.
- HRMS: employee, attendance, leave, shift, recruitment, manpower, payroll, payslip, payout, audit and report routes under `/api/v1/hrms`. HRMS also exposes employee self-service `GET /my/leave-balances`.

## Frontend calls with no matching backend route at the audit baseline

These are release blockers; a successful frontend build does not make them operational. Two identity dependencies have been removed from the frontend by using existing verified routes; the remaining gaps still require backend implementation.

| Frontend call | Finding | Required backend work |
|---|---|---|
| `GET /api/v1/me/applications` | Not mapped in backend. The frontend no longer calls it: app access is now derived from the mapped, signature-validated `GET /api/v1/organizations/current/license` response. | Keep the signed licence as source of truth; add a dedicated app-access endpoint only if a server-side aggregate is needed. |
| `GET /api/v1/applications/{applicationCode}/branches` | Not mapped. The frontend branch selector now uses mapped `GET /api/v1/branches/`, which returns the active membership's permitted branch scope; it filters the selector by the signed application licence. | Implement app-specific branch enablement/roles before claiming branch-level app entitlements. |
| `GET /api/v1/branches/{branchId}/operations/menu` | Not mapped. POS and Waiter order composer currently call it. | Add branch/channel-aware operational menu, with server-side effective price, tax, variant, modifier and assortment resolution. |
| `GET /api/v1/public/branches/{branchId}/menu` | Not mapped. Guest storefront currently calls it. | Add anonymous menu read constrained to active branch, online assortment, public ordering license and effective price. |
| `GET /api/v1/public/branches/{branchId}/orders/{orderId}/status` | Not mapped. Guest status polling currently calls it. | Add token-hash-verified guest order status; expose only safe customer-facing fields. |
| `GET /api/v1/branches/{branchId}/token-display/active-orders` | Not mapped. Token Display currently calls it. | Add token-display entitlement-gated queue projection with a safe public display access mechanism. |
| `/api/v1/subscriptions/**` and `/api/v1/customer/subscription-**` | These routes are not mapped in backend `Program.cs`. Unsupported frontend mutations were removed; the Management pages now show verified licence data and explicitly disable app-scoped role/subscription checkout controls. | Implement app-scoped branch roles and customer subscription/bundle lifecycle before enabling these screens. |

## Explicitly incomplete workflows

- POS cashier session opening/closing, cash float, paid-in/paid-out, cash variance, receipt/reprint and discount approval: not mapped in the backend API host.
- Waiter table transfer, merge, split bill and assigned-table workload: not mapped.
- Kitchen recipe/instructions view and station routing/configuration: no dedicated API routes.
- Token Display public queue access and independent Ready/Preparing entitlement gates: no dedicated API routes.
- Operations pulse is a frontend composition of existing endpoints, not a backend aggregate/reporting contract. Advanced analytics and shift operations are not mapped.
- Application-specific role assignments are not implemented in the current identity model. Current backend membership roles and branch grants are global, not a per-application branch role matrix.
- Subscription checkout/bundle lifecycle is not implemented in the backend API host. Do not treat installation license issuance as a customer subscription billing workflow.
- Backend licensing currently defines Management, Pos, Waiter, Kitchen, CustomerOrdering, TokenDisplay, KitchenTv and Hrms interfaces. The frontend's separate Operations app is not a separate backend ProductInterface in the current contract.

## Acceptance rules

1. Do not mark any call above as complete until the backend route is mapped, tenant/branch/license/role checks are verified, request/response DTOs are documented, and PostgreSQL integration tests cover authorization and lifecycle behavior.
2. Do not simulate a successful payment, cash session, transfer, split bill, subscription or payroll payout.
3. Guest ordering must remain anonymous and must never receive staff tokens.
4. HRMS remains a separate frontend build/interface and must use the backend Hrms interface and StaffManagement/Payroll capabilities.
5. A build, unit test or static source guard is not a production deployment or end-to-end acceptance test.

## Evidence links

- Backend API host: `src/RestaurantERP.Api/Program.cs`
- HRMS route map: `src/RestaurantERP.Api/Hrms/HrmsEndpointExtensions.cs`
- Dining route map: `src/RestaurantERP.Api/Dining/DiningEndpoints.cs`
- Order contract: `docs/orders-and-operations.md`
- HRMS contract: `docs/hrms-api.md`
- Licensing/deployment limitations: `docs/licensing-and-entitlements.md`
