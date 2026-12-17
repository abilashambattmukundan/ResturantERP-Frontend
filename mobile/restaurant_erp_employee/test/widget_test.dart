import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:restaurant_erp_employee/src/app.dart';
import 'package:restaurant_erp_employee/src/core/security/auth_configuration.dart';
import 'package:restaurant_erp_employee/src/core/security/auth_providers.dart';

class _SignedOutNotifier extends AuthenticationNotifier {
  @override
  Future<bool> build() async => false;
}

void main() {
  testWidgets('requires organization sign-in before employee services',
      (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authenticatedProvider.overrideWith(_SignedOutNotifier.new),
        ],
        child: const RestaurantErpEmployeeApp(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('RestaurantERP Employee'), findsOneWidget);
    expect(find.text('Sign in securely'), findsNothing);
    expect(
      find.textContaining('Mobile sign-in is not configured'),
      findsOneWidget,
    );
  });

  test('does not report sign-in as configured without build settings', () {
    expect(AuthConfiguration.current.isConfigured, isFalse);
  });
}
