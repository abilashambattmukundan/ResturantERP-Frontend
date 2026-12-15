import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/security/session_store.dart';
import 'branch.dart';

final branchRepositoryProvider = Provider<BranchRepository>(
  (ref) => BranchRepository(ref.watch(apiClientProvider)),
);

final availableBranchesProvider = FutureProvider<List<EmployeeBranch>>(
  (ref) => ref.watch(branchRepositoryProvider).getAvailableBranches(),
);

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
    return branches.length == 1 ? branches.first : null;
  }

  Future<void> select(EmployeeBranch branch) async {
    state = const AsyncLoading();
    state = await AsyncValue.guard(() async {
      await ref.read(sessionStoreProvider).saveBranchId(branch.id);
      return branch;
    });
  }

  Future<void> clear() async {
    await ref.read(sessionStoreProvider).clearBranchId();
    state = const AsyncData(null);
  }
}
