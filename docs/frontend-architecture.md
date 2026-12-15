# Frontend architecture and maintainability standard

## Non-negotiable component size
- Every React component file (.tsx) must remain at or below **700 lines**.
- CI runs `npm run check:component-size`; exceeding the limit fails validation.
- A file approaching 600 lines should be decomposed before adding another workflow.
- Split by responsibility: page composition, feature sections, data hooks, form components, table components and dialogs.
- Keep each component focused. Do not split purely to create tiny files or duplicate state.

## Folder ownership

```text
src/
  app/                         # bootstrap, router, providers, app registry
  components/
    common/                    # reusable UI primitives and cross-app patterns
    layout/                    # app shell, navigation, branch switcher
  features/
    management/                # components/hooks/pages/services/schemas/types
    pos/                       # components/hooks/pages/services/schemas/types
    waiter/                    # components/hooks/pages/services/schemas/types
    kitchen/                   # components/hooks/pages/services/schemas/types
    token-display/             # components/hooks/pages/services/schemas/types
    online-ordering/           # components/hooks/pages/services/schemas/types
    operations/                # components/hooks/pages/services/schemas/types
    hrms/                      # components/hooks/pages/services/schemas/types
  lib/
    api/                       # HTTP client, interceptors, error normalization
    auth/                      # Entra/MSAL adapter
    realtime/                  # SignalR clients
  shared/
    contracts/                 # cross-app API DTOs only
    hooks/
    utils/
```

## Dependency rules
1. A feature may import from components/common, components/layout, shared and lib.
2. A feature must not import another feature's internal components, hooks or services.
3. Cross-feature workflows must use an explicit shared contract or backend API; no circular imports.
4. Common UI must not contain restaurant-specific business rules.
5. Each feature owns its API service, Zod schemas, domain types and tests.
6. HRMS is an independent application boundary and must not depend on Management UI modules.
7. Online ordering uses public endpoints and guest-order tokens; staff Entra authorization must not be required for customer checkout.\n8. Shared workflows (such as the POS/Waiter order composer) belong in `shared/`; app-specific page adapters and policy remain in their owning feature.\n9. Shared code must never import from a feature. Feature-to-feature imports are prohibited; use a shared contract/service or compose features at the application router.

## Component responsibilities
- Pages compose feature components and coordinate route-level loading.
- Hooks own query/mutation orchestration and derived state.
- Services own HTTP requests and endpoint paths.
- Schemas validate user input and API payloads at boundaries.
- Types describe API DTOs and feature domain models.
- Shared components own presentation only; they do not call feature APIs.

## Performance clarification
More components improve readability and make changes easier to isolate, but **do not automatically make an application faster**. Performance comes from controlling renders, query caching, lazy-loading routes, virtualization for large lists, memoization only where profiling justifies it, and keeping bundles separated by application.

## Quality gates
- TypeScript strict validation.
- Unit and component tests for state transitions and error cases.
- API contract tests for endpoint paths and DTOs.
- 700-line component-file check.\n- Feature dependency boundary check (no cross-feature imports or legacy monolithic service imports).
- Build each of the eight application targets independently.
- Do not show fabricated business metrics or report a mutation as successful before the API confirms it.
