import 'package:flutter_test/flutter_test.dart';
import 'package:restaurant_erp_employee/src/app.dart';

void main() {
  testWidgets('shows attendance workspace without claiming a punch',
      (tester) async {
    await tester.pumpWidget(const RestaurantErpEmployeeApp());

    expect(find.text('My attendance'), findsOneWidget);
    expect(find.text('No confirmed punch-in yet'), findsOneWidget);
    expect(
      find.text(
        'Attendance actions will be enabled after secure sign-in, branch selection and API synchronization are connected. No attendance has been recorded on this screen.',
      ),
      findsOneWidget,
    );
  });
}
