# RestaurantERP Employee — Flutter

This is the employee-facing mobile application. React/Vite remains the web management client.

## Requirements

- Flutter stable with Dart 3
- Android SDK for Android builds
- Xcode on macOS for iOS builds

## Generate native projects

The repository tracks the shared Dart application. Generate platform runners locally:

```sh
cd mobile/restaurant_erp_employee
flutter create --platforms=android,ios --project-name restaurant_erp_employee .
```

For Android AppAuth, set the `appAuthRedirectScheme` manifest placeholder in
`android/app/build.gradle.kts` to `com.restaurant.erp.employee`. On iOS, register
`com.restaurant.erp.employee` under `CFBundleURLTypes` in `ios/Runner/Info.plist`.
The CI workflow applies both native settings for its generated runners. Register
the matching redirect URI and post-logout redirect URI with the identity provider.

For Android release builds using SQLCipher, ensure `android/app/proguard-rules.pro`
contains `-keep class net.sqlcipher.** { *; }`. The Flutter CI workflow creates this
rule before building the release APK.

## Configure OIDC

Use a public mobile client with Authorization Code + PKCE. Do not embed a client
secret in the mobile application.

Pass these values at build time:

```sh
flutter run \
  --dart-define=AUTH_ISSUER=https://login.microsoftonline.com/TENANT_ID/v2.0 \
  --dart-define=AUTH_CLIENT_ID=PUBLIC_MOBILE_CLIENT_ID \
  --dart-define=AUTH_API_SCOPE=api://RESTAURANT_ERP_API/access_as_user \\\n  --dart-define=AUTH_REDIRECT_URL=com.restaurant.erp.employee:/oauthredirect \
  --dart-define=RESTAURANT_ERP_API_BASE_URL=https://api.example.com
```

The issuer, public client ID and redirect URI must match the organization's
identity-provider registration and API audience configuration. The current
implementation prepares the OIDC PKCE flow; no live Entra sign-in has been
performed as part of this work.

## Run and validate

```sh
flutter pub get
dart format .
flutter analyze
flutter test
flutter run
```

## Implemented mobile foundation

- Material 3 employee application shell.
- OIDC authorization-code/PKCE sign-in integration and secure token storage.
- Secure branch selection using the HRMS `GET /api/v1/hrms/branches` endpoint.
- Attendance history using `GET /api/v1/hrms/my/attendance`.
- Punch-in and punch-out through a SQLCipher-encrypted local outbox and `POST /api/v1/hrms/attendance/sync`.
- Per-event accepted, rejected and conflict reconciliation; pending events survive process restarts.
- Automatic synchronization when connectivity returns, with manual retry for rejected/conflicting events.
- Cached last-confirmed punch state to permit offline clock actions without presenting queued punches as confirmed.
- Sign-out and local session clearing.
- Employee QR challenge generation with a 60-second expiry and kiosk pairing QR scanning.
- Manager kiosk enrollment, secure credential storage, rotation and revocation; dedicated kiosk mode remains available after employee sign-out and redeems employee QR challenges without a user session.
- Six-digit attendance PIN enrollment/change/verification with server-enforced lockout.
- Widget and model parsing tests.
- CI workflow for Dart formatting, analysis, Android emulator persistence tests, Android debug/release builds and iOS build validation.

## Remaining acceptance work

- Live Entra sign-in and RP-initiated logout callback against the organization's registered tenant. The app attempts the OIDC end-session endpoint and always clears local access, refresh and ID tokens; provider-side refresh-token revocation remains controlled by the identity provider/admin policy.
- Real-device validation of SQLCipher storage, connectivity transitions, process termination, camera permissions, QR expiry and device clock skew.
- Shift break display and production roster acceptance.
- Verify PIN policy enforcement in the organization's attendance rules before making PIN mandatory for punches.
- Production build configuration, iOS/Android store signing and device acceptance.

A queued or locally staged punch must never be displayed as confirmed. Only a
successful API response is authoritative. Device location must be collected only
when the configured branch attendance policy requires it.
