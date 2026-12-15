import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/security/session_store.dart';
import 'branch.dart';

final branchRepositoryProvider = Provider<BranchRepository>(
  (ref) => BranchRepository(ref.watch(apiClientProvider)),
);

final availableBranchesProvider =
    FutureProvider<List<EmployeeBranch>>((ref) async {
  try {
    return await ref.watch(branchRepositoryProvider).getAvailableBranches();
  } catch (_) {
    // Offline startup may use only the last branch explicitly selected by this
    // signed-in employee. It is never a substitute for server authorization.
    final snapshot =
        await ref.read(sessionStoreProvider).readBranchSnapshot();
    if (snapshot == null) rethrow;
    return <EmployeeBranch>[EmployeeBranch.fromJson(snapshot)];
  }
});

final selectedBranchProvider =
    AsyncNotifierProvider<SelectedBranchNotifier, EmployeeBranch?>(
  SelectedBranchNotifier.new,
);

class SelectedBranchNotifier extends AsyncNotifier<EmployeeBranch?> {
  @override
  Future<EmployeeBranch?> build() async {
    final branches = await ref.watch(availableBranchesProvider.future);
    if (branches.isEmpty) return null;

    final store = ref.read(sessionStoreProvider);
    final savedId = await store.readBranchId();
    for (final branch in branches) {
      if (branch.id == savedId) return branch;
    }
    if (branches.length == 1) {
      final branch = branches.first;
      await store.saveBranchSnapshot(
        id: branch.id,
        name: branch.name,
        code: branch.code,
        timeZoneId: branch.timeZoneId,
      );
      return branch;
    }
    return null;
  }

  Future<void> select(EmployeeBranch branch) async {
    state = const AsyncLoading();
    state = await AsyncValue.guard(() async {
      await ref.read(sessionStoreProvider).saveBranchSnapshot(
            id: branch.id,
            name: branch.name,
            code: branch.code,
            timeZoneId: branch.timeZoneId,
          );
      return branch;
    });
  }

  Future<void> clear() async {
    await ref.read(sessionStoreProvider).clearBranchId();
    state = const AsyncData(null);
  }
}
