import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/security/session_store.dart';
import '../branch/branch_providers.dart';
import 'attendance_record.dart';
import 'attendance_correction_request.dart';
import 'attendance_repository.dart';
import 'attendance_outbox_store.dart';
import 'attendance_sync_service.dart';

final attendanceOutboxStoreProvider = Provider<AttendanceOutboxStore>((ref) {
  final store = AttendanceOutboxStore(const FlutterSecureStorage());
  ref.onDispose(() => store.close());
  return store;
});

final attendanceOutboxProvider =
    FutureProvider<List<AttendanceOutboxEvent>>((ref) async {
  final ownerScope = await ref.watch(sessionStoreProvider).readIdentityScope();
  if (ownerScope == null) return const <AttendanceOutboxEvent>[];
  return ref.watch(attendanceOutboxStoreProvider).all(ownerScope: ownerScope);
});

final attendanceSyncServiceProvider = Provider<AttendanceSyncService>((ref) {
  final service = AttendanceSyncService(
    dio: ref.watch(apiClientProvider),
    store: ref.watch(attendanceOutboxStoreProvider),
    sessionStore: ref.watch(sessionStoreProvider),
    onChanged: () {
      ref.invalidate(attendanceOutboxProvider);
      ref.invalidate(myAttendanceProvider);
    },
  );
  service.start();
  ref.onDispose(service.dispose);
  return service;
});

final attendanceRepositoryProvider = Provider<AttendanceRepository>(
  (ref) => AttendanceRepository(ref.watch(apiClientProvider)),
);

final myAttendanceProvider = FutureProvider<List<AttendanceRecord>>((ref) async {
  final branch = await ref.watch(selectedBranchProvider.future);
  if (branch == null) return const <AttendanceRecord>[];
  final records = await ref.watch(attendanceRepositoryProvider).getMyAttendance(
        branchId: branch.id,
        from: DateTime.now().subtract(const Duration(days: 30)),
        to: DateTime.now(),
      );
  final today = DateTime.now();
  final current = records.where((record) =>
      record.workDate.year == today.year &&
      record.workDate.month == today.month &&
      record.workDate.day == today.day).firstOrNull;
  await ref.read(attendanceOutboxStoreProvider).saveLastKnownOpen(
        branch.id,
        current?.punchInUtc != null && current?.punchOutUtc == null,
      );
  return records;
});

final attendanceCachedOpenProvider = FutureProvider<bool>((ref) async {
  final branch = await ref.watch(selectedBranchProvider.future);
  if (branch == null) return false;
  return ref.watch(attendanceOutboxStoreProvider).readLastKnownOpen(branch.id);
});


final myAttendanceCorrectionRequestsProvider =
    FutureProvider<List<AttendanceCorrectionRequest>>((ref) async {
  final branch = await ref.watch(selectedBranchProvider.future);
  if (branch == null) return const <AttendanceCorrectionRequest>[];
  return ref.watch(attendanceRepositoryProvider).getMyCorrectionRequests(
        branchId: branch.id,
      );
});

final attendanceActionsProvider =
    AsyncNotifierProvider<AttendanceActionsNotifier, void>(
  AttendanceActionsNotifier.new,
);

class AttendanceActionsNotifier extends AsyncNotifier<void> {
  @override
  Future<void> build() async {}



  Future<void> cancelCorrectionRequest(String requestId) async {
    final branch = await ref.read(selectedBranchProvider.future);
    if (branch == null) throw StateError('Select a branch before cancelling a request.');
    state = const AsyncLoading();
    state = await AsyncValue.guard(() async {
      await ref.read(attendanceRepositoryProvider).cancelCorrectionRequest(
            branchId: branch.id,
            requestId: requestId,
          );
      ref.invalidate(myAttendanceCorrectionRequestsProvider);
    });
    state.requireValue;
  }

  Future<void> submitCorrection({
    required String attendanceId,
    required String status,
    required DateTime? punchInUtc,
    required DateTime? punchOutUtc,
    required String reason,
  }) async {
    final branch = await ref.read(selectedBranchProvider.future);
    if (branch == null) throw StateError('Select a branch before requesting a correction.');
    state = const AsyncLoading();
    state = await AsyncValue.guard(() async {
      await ref.read(attendanceRepositoryProvider).createCorrectionRequest(
            branchId: branch.id,
            attendanceId: attendanceId,
            status: status,
            punchInUtc: punchInUtc,
            punchOutUtc: punchOutUtc,
            reason: reason,
          );
      ref.invalidate(myAttendanceCorrectionRequestsProvider);
    });
    state.requireValue;
  }

  Future<void> punchIn() => _submit(punchIn: true);

  Future<void> punchOut() => _submit(punchIn: false);

  Future<void> _submit({required bool punchIn}) async {
    final branch = await ref.read(selectedBranchProvider.future);
    if (branch == null) {
      throw StateError('Select a branch before recording attendance.');
    }
    state = const AsyncLoading();
    state = await AsyncValue.guard(() async {
      await ref.read(attendanceSyncServiceProvider).enqueueAndSync(
            branchId: branch.id,
            action: punchIn ? 'punch-in' : 'punch-out',
          );
      ref.invalidate(myAttendanceProvider);
      ref.invalidate(attendanceOutboxProvider);
    });
    state.requireValue;
  }
}
