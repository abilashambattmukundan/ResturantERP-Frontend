import 'package:flutter_appauth/flutter_appauth.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import 'package:restaurant_erp_employee/src/core/security/auth_configuration.dart';
import 'package:restaurant_erp_employee/src/core/security/auth_service.dart';
import 'package:restaurant_erp_employee/src/core/security/session_store.dart';

class _MockSecureStorage extends Mock implements FlutterSecureStorage {}
class _MockFlutterAppAuth extends Mock implements FlutterAppAuth {}

void main() {
  late _MockSecureStorage storage;
  late _MockFlutterAppAuth appAuth;
  late SessionStore store;
  final values = <String, String>{};

  setUpAll(() {
    registerFallbackValue(EndSessionRequest());
  });

  setUp(() {
    storage = _MockSecureStorage();
    appAuth = _MockFlutterAppAuth();
    values.clear();

    when(() => storage.read(key: any(named: 'key'))).thenAnswer(
      (invocation) async => values[invocation.namedArguments[#key] as String],
    );
    when(() => storage.write(
      key: any(named: 'key'),
      value: any(named: 'value'),
    )).thenAnswer((invocation) async {
      final key = invocation.namedArguments[#key] as String;
      final value = invocation.namedArguments[#value] as String?;
      if (value == null) {
        values.remove(key);
      } else {
        values[key] = value;
      }
    });
    when(() => storage.delete(key: any(named: 'key'))).thenAnswer((invocation) async {
      values.remove(invocation.namedArguments[#key] as String);
    });

    store = SessionStore(storage);
  });

  test('attempts OIDC end-session and clears local tokens if provider logout fails', () async {
    await store.saveAccessToken('access-token');
    await store.saveRefreshToken('refresh-token');
    await store.saveIdToken('id-token');
    when(() => appAuth.endSession(any())).thenThrow(StateError('identity provider offline'));

    final service = AuthService(
      appAuth: appAuth,
      sessionStore: store,
      configuration: const AuthConfiguration(
        issuer: 'https://login.microsoftonline.com/tenant/v2.0',
        clientId: 'restaurant-erp-mobile',
        redirectUrl: 'com.restaurant.erp.employee:/oauthredirect',
        scopes: <String>['openid', 'profile', 'offline_access'],
      ),
    );

    await service.signOut();

    final request = verify(() => appAuth.endSession(captureAny())).captured.single
        as EndSessionRequest;
    expect(request.idTokenHint, 'id-token');
    expect(request.postLogoutRedirectUrl, 'com.restaurant.erp.employee:/oauthredirect');
    expect(request.issuer, 'https://login.microsoftonline.com/tenant/v2.0');
    expect(await store.readAccessToken(), isNull);
    expect(await store.readRefreshToken(), isNull);
    expect(await store.readIdToken(), isNull);
  });
}
