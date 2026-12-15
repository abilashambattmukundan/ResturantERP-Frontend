# RestaurantERP Employee — Flutter

This directory contains the Flutter employee mobile application. The React/Vite application remains the web management client.

## Requirements

- Flutter stable with Dart 3
- Android SDK for Android builds
- Xcode on macOS for iOS builds

## Run

```sh
cd mobile/restaurant_erp_employee
flutter pub get
flutter analyze
flutter test
flutter run
```

## Current status

The initial Material 3 attendance workspace and smoke test are scaffolded. Clock-in/out controls intentionally remain disabled until secure authentication, branch selection and the backend attendance contract are connected. Placeholder values are not attendance records.

## Planned feature modules

- Authentication and secure session
- Branch selection and attendance policy
- Attendance punches and idempotent offline outbox
- QR, optional PIN and optional GPS/geofence verification
- Shift roster, breaks, overtime and correction requests
- Leave and payslip self-service

Never treat a queued offline punch as confirmed. Only the API response is authoritative.
