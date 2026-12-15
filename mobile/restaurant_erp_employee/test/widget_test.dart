import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:restaurant_erp_employee/src/app.dart';
import 'package:restaurant_erp_employee/src/features/branch/branch.dart';
import 'package:restaurant_erp_employee/src/features/branch/branch_providers.dart';

void main() {
  testWidgets('shows branch access state without fabricating attendance',
      (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: <Override>[
          availableBranchesProvider.overrideWith(
            (ref) async => <EmployeeBranch>[],
          ),
        ],
        child: const RestaurantErpEmployeeApp(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('My attendance'), findsOneWidget);
    expect(find.text('No branch access'), findsOneWidget);
    expect(
      find.text('Your HRMS account has no active branch assigned.'),
      findsOneWidget,
    );
  });
}
