import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:restaurant_erp_employee/src/features/self_service/self_service_page.dart';
import 'package:restaurant_erp_employee/src/features/self_service/self_service_providers.dart';

void main() {
  testWidgets('renders shifts leave and payslips service tabs',
      (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          myShiftAssignmentsProvider.overrideWith(
            (ref) async => <Map<String, dynamic>>[],
          ),
          myLeaveRequestsProvider.overrideWith(
            (ref) async => <Map<String, dynamic>>[],
          ),
          myLeaveBalancesProvider.overrideWith(
            (ref) async => <Map<String, dynamic>>[],
          ),
          myPayslipsProvider.overrideWith(
            (ref) async => <Map<String, dynamic>>[],
          ),
        ],
        child: const MaterialApp(
          home: EmployeeSelfServicePage(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Shifts'), findsOneWidget);
    expect(find.text('Leave'), findsOneWidget);
    expect(find.text('Payslips'), findsOneWidget);
    expect(find.text('No upcoming shifts'), findsOneWidget);

    await tester.tap(find.text('Leave'));
    await tester.pumpAndSettle();
    expect(find.text('Leave balance'), findsOneWidget);
    expect(find.text('You have no leave requests.'), findsOneWidget);
  });
}
