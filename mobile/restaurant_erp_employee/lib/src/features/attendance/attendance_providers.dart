import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../branch/branch_providers.dart';
import 'attendance_record.dart';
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

final attendanceActionsProvider =
    AsyncNotifierProvider<AttendanceActionsNotifier, void>(
  AttendanceActionsNotifier.new,
);

class AttendanceActionsNotifier extends AsyncNotifier<void> {
  @override
  Future<void> build() async {}

  Future<void> punchIn() => _submit('/api/v1/hrms/attendance/punch-in');

  Future<void> punchOut() => _submit('/api/v1/hrms/attendance/punch-out');

  Future<void> _submit(String path) async {
    final branch = await ref.read(selectedBranchProvider.future);
    if (branch == null) {
      throw StateError('Select a branch before recording attendance.');
    }
    state = const AsyncLoading();
    state = await AsyncValue.guard(() async {
      await ref.read(apiClientProvider).post<void>(
        path,
        queryParameters: <String, Object>{'branchId': branch.id},
      );
      ref.invalidate(myAttendanceProvider);
    });
  }
}
