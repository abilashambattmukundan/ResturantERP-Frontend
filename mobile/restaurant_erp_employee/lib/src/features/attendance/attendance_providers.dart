import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/security/session_store.dart';
import '../branch/branch_providers.dart';
import 'attendance_record.dart';
import 'attendance_correction_request.dart';
import 'attendance_repository.dart';

final attendanceRepositoryProvider = Provider<AttendanceRepository>(
  (ref) => AttendanceRepository(ref.watch(apiClientProvider)),
);

final myAttendanceProvider = FutureProvider<List<AttendanceRecord>>((ref) async {
  final branch = await ref.watch(selectedBranchProvider.future);
  if (branch == null) return const <AttendanceRecord>[];
  return ref.watch(attendanceRepositoryProvider).getMyAttendance(
        branchId: branch.id,
        from: DateTime.now().subtract(const Duration(days: 30)),
        to: DateTime.now(),
      );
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

  Future<void> punchIn() => _submit(
        '/api/v1/hrms/attendance/punch-in',
        punchIn: true,
      );

  Future<void> punchOut() => _submit(
        '/api/v1/hrms/attendance/punch-out',
        punchIn: false,
      );

  Future<void> _submit(String path, {required bool punchIn}) async {
    final branch = await ref.read(selectedBranchProvider.future);
    if (branch == null) {
      throw StateError('Select a branch before recording attendance.');
    }
    state = const AsyncLoading();
    state = await AsyncValue.guard(() async {
      final sessionStore = ref.read(sessionStoreProvider);
      final requestId = await sessionStore.getOrCreateAttendanceRequestId(
        punchIn: punchIn,
      );
      await ref.read(apiClientProvider).post<void>(
        path,
        queryParameters: <String, Object>{'branchId': branch.id},
        options: Options(
          headers: <String, String>{'Idempotency-Key': requestId},
        ),
      );
      await sessionStore.clearAttendanceRequestId(punchIn: punchIn);
      ref.invalidate(myAttendanceProvider);
    });
  }
}
