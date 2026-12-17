import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:restaurant_erp_employee/src/features/attendance/attendance_outbox_store.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('SQLCipher outbox survives database close and reopen', (tester) async {
    await tester.runAsync(() async {
      // Milestone output makes emulator/plugin stalls diagnosable from CI logs.
      print('SQLCipher integration: test started');
      const secureStorage = FlutterSecureStorage();
      final ownerScope = 'integration-test:${DateTime.now().microsecondsSinceEpoch}';
      print('SQLCipher integration: secure storage initialized');
      final firstStore = AttendanceOutboxStore(secureStorage);
      AttendanceOutboxStore? reopenedStore;

      try {
        print('SQLCipher integration: enqueue starting');
        final created = await firstStore.enqueue(
          'punch-in',
          branchId: 'integration-branch',
          ownerScope: ownerScope,
          latitude: 11.25,
          longitude: 75.78,
          accuracyMeters: 9,
          locationCapturedAtUtc: DateTime.now().toUtc(),
        );
        print('SQLCipher integration: enqueue completed; closing database');
        await firstStore.close();
        print('SQLCipher integration: first database closed');

        reopenedStore = AttendanceOutboxStore(secureStorage);
        print('SQLCipher integration: reopening database');
        final restored = await reopenedStore.all(ownerScope: ownerScope);
        print('SQLCipher integration: reopened database; validating persisted event');

        expect(restored, hasLength(1));
        expect(restored.single.eventId, created.eventId);
        expect(restored.single.branchId, 'integration-branch');
        expect(restored.single.latitude, 11.25);
        expect(restored.single.longitude, 75.78);
        expect(restored.single.accuracyMeters, 9);

        print('SQLCipher integration: persistence validated; applying accepted outcome');
        await reopenedStore.applyOutcome(created.eventId, 'accepted', null);
        expect(await reopenedStore.all(ownerScope: ownerScope), isEmpty);
        print('SQLCipher integration: test completed successfully');
      } finally {
        await firstStore.close();
        await reopenedStore?.close();
      }
    });
  });
}
