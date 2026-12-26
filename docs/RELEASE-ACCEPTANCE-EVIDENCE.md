# RestaurantERP release acceptance evidence

## CI completed

- Frontend PR #56 latest commit: `c334179801c04b9f447a5fa063cee776bb74b32c`.
- Frontend run: https://github.com/kannanambatt0606/ResturantERP-Frontend/actions/runs/51973789519 — all eight application jobs passed TypeScript validation, guard checks, unit tests and production builds.
- Backend PR #111 latest commit: `f484d8db1ae3f45433bd78059c8418b802f338cb`.
- Backend run: https://github.com/kannanambatt0606/RestaurantERP-Backend/actions/runs/51972976040 — .NET build, unit tests, PostgreSQL integration tests, Docker image and EF bundle build, clean migration install/repeatability and existing-schema upgrade/data-preservation/repeatability all passed.

## Browser-backed offline POS acceptance

The frontend CI includes a Chromium suite that exercises the production IndexedDB outbox and synchronization function in a real browser context. It covers:
- offline network emulation and local draft capture;
- persistence after the Chromium process is closed and reopened with the same user profile;
- retry after the server committed an order but the response was lost;
- retry after the server captured cash but the response was lost;
- a single claim across two simultaneously open POS tabs; two isolated browser profiles concurrently submitting identical order/payment idempotency keys;
- recovery after a tab closes and its lease expires;
- encryption at rest and organization/user/branch isolation.

The API in these tests is an idempotent test double intercepted by Playwright. These checks validate browser storage and client synchronization behavior, not connectivity to a deployed staging API, physical cash drawers or live payment providers.


The browser suite also mounts the actual Waiter and Kitchen voice components with a controlled SpeechRecognition adapter. It checks that all ten configured locale values are passed to the browser recognition object, that locale-specific menu phrases create the correct Waiter draft and Kitchen preview, and that Kitchen status changes still require the explicit confirmation click. This is an app-wiring/parser contract test; it does not measure real speech-to-text accuracy or regional accent performance.

## Real-device speech acceptance

See [VOICE-DEVICE-ACCEPTANCE.md](VOICE-DEVICE-ACCEPTANCE.md). Parser and selected-locale contract tests are automated. Real speech-to-text accuracy must be recorded on the actual browser/microphone combinations used by restaurant staff.

## Branch-local hourly report acceptance

The PostgreSQL integration suite validates local-hour buckets, per-currency grouping, zero-order hours and peak/quiet labels using seeded data and the configured branch time zone. Production acceptance still requires reconciling the output against actual approved POS orders for each staging branch and timezone over representative business weeks.

## Staging release gate

No staging URL, staging credentials, production-like branch dataset or physical terminal/microphone was available to this CI workflow. Do not treat the CI result as evidence that those manual checks occurred. Keep both PRs unmerged until:
1. the exact paired frontend/backend commits are deployed to an isolated staging environment;
2. offline POS tests are repeated on the target POS terminals;
3. speech locale tests are completed and recorded per supported device/browser;
4. hourly report rows are reconciled against the staging database's approved POS orders and branch time zones;
5. the release owner signs the staging evidence.
