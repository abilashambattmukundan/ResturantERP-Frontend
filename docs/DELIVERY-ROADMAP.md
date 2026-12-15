# Frontend Delivery Roadmap

1. Foundation: application registry, shared shell, navigation, theming, build matrix and API client.
2. Identity and access: Entra MSAL per app, app access/entitlement discovery, branch switching, permissions and guarded routing.
3. Management: organization/branch, identity/membership, applications/subscriptions, catalogue, dining areas/tables and operational admin.
4. POS: order entry, dine-in area/table pricing, modifiers, payment lifecycle and cash-session work only when endpoints exist.
5. Waiter: QR/table resolution, table-side order capture and service workload.
6. Kitchen: live ticket board, legal transitions, realtime reconnect and accessible alerts.
7. Token Display: public queue and ready state only where supported by backend.
8. Online Ordering: anonymous menu, guest checkout, guest token handling, Razorpay checkout and secure status.
9. Operations: procurement, inventory controls and branch operations backed by real APIs.
10. HRMS: separate interface/deployment; recruitment, employees, attendance, leave, shifts, payroll and payouts.
11. Release: API integration coverage, contract tests, responsive/accessibility audit, PWA/offline boundaries, security headers, environment matrix and per-app deployment CI.

## Acceptance gate
No feature is complete until its API contract, authorization, error handling, loading/empty states, tests, responsive behavior and deployment selection pass. Main merge is reserved for the end-to-end suite release.
