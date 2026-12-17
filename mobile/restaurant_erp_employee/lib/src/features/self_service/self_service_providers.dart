import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../branch/branch_providers.dart';
import 'employee_self_service_repository.dart';

final employeeSelfServiceRepositoryProvider =
    Provider<EmployeeSelfServiceRepository>(
  (ref) => EmployeeSelfServiceRepository(ref.watch(apiClientProvider)),
);

final myShiftAssignmentsProvider =
    FutureProvider<List<Map<String, dynamic>>>((ref) async {
  final branch = await ref.watch(selectedBranchProvider.future);
  if (branch == null) return const <Map<String, dynamic>>[];
  return ref.watch(employeeSelfServiceRepositoryProvider).getMyShifts(
        branch.id,
        from: DateTime.now(),
        to: DateTime.now().add(const Duration(days: 60)),
      );
});

final myLeaveRequestsProvider =
    FutureProvider<List<Map<String, dynamic>>>((ref) async {
  final branch = await ref.watch(selectedBranchProvider.future);
  if (branch == null) return const <Map<String, dynamic>>[];
  return ref
      .watch(employeeSelfServiceRepositoryProvider)
      .getMyLeaveRequests(branch.id);
});

final myLeaveBalancesProvider =
    FutureProvider<List<Map<String, dynamic>>>((ref) async {
  final branch = await ref.watch(selectedBranchProvider.future);
  if (branch == null) return const <Map<String, dynamic>>[];
  return ref
      .watch(employeeSelfServiceRepositoryProvider)
      .getMyLeaveBalances(branch.id);
});

final myEmployeeProfileProvider =
    FutureProvider<Map<String, dynamic>>((ref) async {
  final branch = await ref.watch(selectedBranchProvider.future);
  if (branch == null) return <String, dynamic>{};
  return ref
      .watch(employeeSelfServiceRepositoryProvider)
      .getMyProfile(branch.id);
});

final availableLeaveTypesProvider =
    FutureProvider<List<Map<String, dynamic>>>((ref) async {
  final branch = await ref.watch(selectedBranchProvider.future);
  if (branch == null) return const <Map<String, dynamic>>[];
  return ref
      .watch(employeeSelfServiceRepositoryProvider)
      .getLeaveTypes(branch.id);
});

final myPayslipsProvider =
    FutureProvider<List<Map<String, dynamic>>>((ref) async {
  final branch = await ref.watch(selectedBranchProvider.future);
  if (branch == null) return const <Map<String, dynamic>>[];
  return ref
      .watch(employeeSelfServiceRepositoryProvider)
      .getMyPayslips(branch.id);
});
