# RestaurantERP release acceptance evidence

## Paired release commits

- Frontend: PR #56, commit `d7df442d1126b2a7f8ed4988ba2e178e8e784c9a`.
- Backend operations: PR #111, commit `ac1a11bcbf6a3c2201ee65ed37b2e3a45114b2c9`.
- Backend commercial recurring billing and staging bootstrap: PR #105, commit `9fec5d6f0b2298943ae65bbd051f386fed4e0c75`.
- At the time of the last comparison, the feature branches for PRs #56, #111 and #105 were ahead of `main` and had zero commits behind. Recheck merge base and CI immediately before any merge.

## CI completed

- Frontend run: https://github.com/kannanambatt0606/ResturantERP-Frontend/actions/runs/51977576009 — **success** on PR #56's final feature head. All eight application validation/build jobs and the Chromium browser-acceptance job completed successfully.
- The final-head Chromium job log reports **7 tests passed**. It covers offline network emulation, encrypted IndexedDB persistence across browser-process restart, ambiguous order-create response/retry, cash response-loss/retry, same-order cross-tab lease exclusion, two isolated POS browser profiles synchronizing identical idempotency keys to one order and one payment, expired-lease recovery, encrypted-at-rest payload and organization/user/branch isolation. The Waiter/Kitchen component suite verifies all ten configured locale selections and requires explicit Kitchen confirmation.
- Backend operations run: https://github.com/kannanambatt0606/RestaurantERP-Backend/actions/runs/51976734786 — **success** for PR #111. It completed API build, unit tests, PostgreSQL integration tests (including two branches with different time zones and currencies), production Docker image and EF migration bundle, clean-schema migration install/repeatability, previous-release schema build and seeded upgrade, data/backfill/index preservation, and repeatability after the existing-schema upgrade.
- Backend commercial-billing run: https://github.com/kannanambatt0606/RestaurantERP-Backend/actions/runs/51839112287 — **success** on PR #105's head. The complete .NET workflow passed API restore/build, unit tests, PostgreSQL integration tests, production Docker image and EF migration bundle build, clean-schema migration smoke/repeatability, and existing-schema upgrade/data/backfill/index/repeatability. A second push-triggered run also passed: https://github.com/kannanambatt0606/RestaurantERP-Backend/actions/runs/51839109968.

## What the automated browser suite does and does not prove

The POS suite runs Chromium with real IndexedDB and Web Crypto. It uses browser offline emulation, persistent browser profiles, separate isolated browser contexts, and a shared idempotent test API intercepted by Playwright. This validates client storage and synchronization behavior and the duplicate-key contract. It does not exercise a deployed customer API, physical cash drawer, printer, card terminal or real device power/network interruption. Two isolated browser profiles are a simulation of separate POS devices, not physical-terminal acceptance.

The speech browser suite mounts the actual Waiter and Kitchen React components and replaces the browser's SpeechRecognition constructor with a controlled adapter. It verifies that the ten locale values are passed to the recognition API, menu aliases resolve to the correct Waiter draft/Kitchen preview, and Kitchen mutation waits for the explicit confirm action. It does not measure human speech-to-text accuracy, accent variation, microphone performance or kitchen-noise handling.

## Five staging acceptance gates

**Current overall state: BLOCKED ON CUSTOMER STAGING AND PHYSICAL TEST RESOURCES.** CI is green, but no staging acceptance is claimed.

### 1. Deploy paired customer and provisioner applications

Deploy the exact paired commits above to an isolated customer + provisioner staging environment. Use immutable, verified image digests and apply the EF migration bundle to a staging database with a backup and rollback plan. Validate TLS/origins, provisioner and customer identity boundaries, health/readiness, branch entitlements and app-specific API access. Record both deployed image digests and the corresponding source SHAs.

### 2. Razorpay test-mode recurring billing acceptance

Use a dedicated Razorpay test account only. Configure the separate provisioner commercial-billing settings in the staging secret manager:
- `COMMERCIALBILLING_RAZORPAY_MODE=test`
- a test Key ID beginning `rzp_test_`
- its test Key Secret
- a test Webhook Secret

The SystemProvisioner readiness endpoint must report `mode=test`, `apiConfigured=true`, `webhookConfigured=true` and `isReady=true`. Never put secrets in Git, PR comments, issue bodies or this chat. Verify test checkout, callback signature handling, signed webhook lifecycle, duplicate/re-delivered events, one charge ledger entry per provider charge, retry/pending/halted/recovery behavior, scheduled and immediate cancellation, paid-through dates and entitlement projection. The checkout callback alone must not activate a subscription or record a payment. Keep live mode disabled.

### 3. Physical POS acceptance

On each actual target POS terminal/browser and printer/cash drawer combination, verify connected baseline, offline draft capture, actual network interruption, browser close/restart, reconnect and sync, lost API response/retry, same-order duplicate prevention, simultaneous terminal use, cashier/register/session continuity, cash reconciliation, printed receipt and drawer kick. Verify card/UPI cannot be initiated offline. Record terminal/browser/OS, printer/drawer models, test IDs and results. Do not count the Playwright browser-profile simulation as physical device acceptance.

### 4. Real voice acceptance across ten locales

Use production-like menu names and aliases on the actual supported browser/microphone combinations. Test `en-IN`, `ml-IN`, `ta-IN`, `te-IN`, `kn-IN`, `hi-IN`, `de-DE`, `fr-FR`, `es-ES` and `ar-SA`. Record device/browser/OS, speaker and accent, exact transcript, menu/ticket match and corrections. Use at least three speakers where available, five repetitions in quiet conditions and five in normal kitchen noise. Kitchen ticket transitions must still require the explicit confirmation preview. Unsupported browser/locale combinations must be documented and keep manual controls available.

### 5. Reconcile hourly reports to actual branch sales

For each staging branch, export approved POS sales and the management hourly report over representative business weeks. Reconcile by branch-local date/hour and currency, including UTC/local midnight boundaries and daylight-saving changes where applicable. Exclude cancelled, pending and rejected orders according to the documented realized-sales definition. Explain all variances and obtain Finance/Operations sign-off. Deterministic PostgreSQL seed data is not a substitute for this reconciliation.

## Evidence and sign-off

Track execution and attach redacted evidence in the staging acceptance issue (do not attach credentials, tokens, private keys or personal customer data). Record environment, deployed SHAs/digests, timestamp/time zone, tester, hardware/software, test case, expected result, actual result, supporting trace/transaction IDs and pass/fail. Release owner, Operations and Finance must approve their respective sections.

Keep PRs #56 and #111 unmerged until gates 1, 3, 4 and 5 are accepted. Keep PR #105 and commercial Razorpay live mode gated until gate 2 is accepted and reviewed. A green CI run is necessary but not sufficient for customer production acceptance.
