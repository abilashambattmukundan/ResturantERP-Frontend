# RestaurantERP release acceptance evidence

## CI completed

- Frontend PR #56 latest feature commit: `20deda2813d47f6e0e2bf7475a34fe130dedfb7a`.
- Frontend run: https://github.com/kannanambatt0606/ResturantERP-Frontend/actions/runs/51977109374 — passed all eight application jobs plus the Chromium browser-acceptance job.
- Browser acceptance result: **7 passed**. It covers offline network emulation, encrypted IndexedDB persistence across browser-process restart, ambiguous order-create response/retry, cash response-loss/retry, same-order cross-tab lease exclusion, two isolated POS browser profiles synchronizing identical idempotency keys to one order and one payment, expired-lease recovery, encrypted-at-rest payload and organization/user/branch isolation. The Waiter/Kitchen component suite also verifies all ten configured locale selections and requires explicit Kitchen confirmation.
- Backend PR #111 latest feature commit: `ac1a11bcbf6a3c2201ee65ed37b2e3a45114b2c9`.
- Backend run: https://github.com/kannanambatt0606/RestaurantERP-Backend/actions/runs/51976734786 — passed API build, unit tests, PostgreSQL integration tests (including the new two-branch/two-timezone/currency test), production Docker image and EF migration bundle, clean-schema migration install/repeatability, previous-release schema build and seeded upgrade, data/backfill/index preservation, and repeatability after the existing-schema upgrade.

## What the automated browser suite does and does not prove

The POS suite runs Chromium with real IndexedDB and Web Crypto. It uses browser offline emulation, persistent browser profiles, separate isolated browser contexts, and a shared idempotent test API intercepted by Playwright. This validates client storage and synchronization behavior and the duplicate-key contract. It does not exercise a deployed customer API, physical cash drawer, printer, card terminal or real device power/network interruption.

The speech browser suite mounts the actual Waiter and Kitchen React components and replaces the browser's SpeechRecognition constructor with a controlled adapter. It verifies that the ten locale values are passed to the recognition API, menu aliases resolve to the correct Waiter draft/Kitchen preview, and Kitchen mutation waits for the explicit confirm action. It does not measure human speech-to-text accuracy, accent variation or microphone performance.

## Real-device speech acceptance

See [VOICE-DEVICE-ACCEPTANCE.md](VOICE-DEVICE-ACCEPTANCE.md). Real speech-to-text accuracy must be recorded on the actual browser/microphone combinations used by restaurant staff.

## Branch-local hourly report acceptance

PostgreSQL integration tests validate local-hour buckets, currencies, zero-order hours, busiest/quietest flags, cancelled/pending/rejected order filtering and branch entitlement boundaries. The new test `ManagementHourlySales_UsesEachBranchTimeZoneAndKeepsCurrenciesSeparate` seeds two branches in different time zones and verifies branch-local order counts/values and currency separation. This is deterministic integration data, not a reconciliation against a customer's live branch sales. Staging reconciliation against approved POS orders is still required.

## Staging release gate

The repositories contain deployment runbooks and example hostnames only; the frontend deployment runbook explicitly says it does not claim any customer environment has been provisioned. No staging URL, staging credentials, production-like customer sales database, physical POS terminal, microphone or staff test speakers were available to this workflow.

Do not mark staging acceptance complete until:
1. the exact paired frontend/backend feature commits are deployed to an isolated customer staging environment;
2. offline POS tests are repeated on target physical POS terminals, including actual disconnect/power restart/reconnect, cash register/session checks, concurrent devices and payment/API response loss;
3. speech locale tests are recorded per real browser/device and representative staff accents in quiet and normal kitchen noise;
4. hourly results are reconciled against approved POS orders for each staging branch and timezone over representative business weeks, including currency splits and local-day/UTC boundary checks;
5. printer, cash drawer and other required hardware are verified;
6. the release owner signs the staging evidence.

Keep both PRs unmerged until the staging evidence above is recorded. A green CI run is necessary but not sufficient for customer production acceptance.
