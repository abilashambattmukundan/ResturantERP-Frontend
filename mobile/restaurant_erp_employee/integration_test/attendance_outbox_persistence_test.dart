import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:restaurant_erp_employee/src/features/attendance/attendance_outbox_store.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('SQLCipher outbox survives database close and reopen', (tester) async {
    await tester.runAsync(() async {
      const secureStorage = FlutterSecureStorage();
      final ownerScope = 'integration-test:${DateTime.now().microsecondsSinceEpoch}';
      final firstStore = AttendanceOutboxStore(secureStorage);
      AttendanceOutboxStore? reopenedStore;

      try {
        final created = await firstStore.enqueue(
          'punch-in',
          branchId: 'integration-branch',
          ownerScope: ownerScope,
          latitude: 11.25,
          longitude: 75.78,
          accuracyMeters: 9,
          locationCapturedAtUtc: DateTime.now().toUtc(),
        );
        await firstStore.close();

        reopenedStore = AttendanceOutboxStore(secureStorage);
        final restored = await reopenedStore.all(ownerScope: ownerScope);

        expect(restored, hasLength(1));
        expect(restored.single.eventId, created.eventId);
        expect(restored.single.branchId, 'integration-branch');
        expect(restored.single.latitude, 11.25);
        expect(restored.single.longitude, 75.78);
        expect(restored.single.accuracyMeters, 9);

        await reopenedStore.applyOutcome(created.eventId, 'accepted', null);
        expect(await reopenedStore.all(ownerScope: ownerScope), isEmpty);
      } finally {
        await firstStore.close();
        await reopenedStore?.close();
      }
    });
  });
}
