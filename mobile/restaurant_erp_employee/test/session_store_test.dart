import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import 'package:restaurant_erp_employee/src/core/security/session_store.dart';

class _MockSecureStorage extends Mock implements FlutterSecureStorage {}

String _jwt(Map<String, Object> claims) {
  final payload = base64Url.encode(utf8.encode(jsonEncode(claims))).replaceAll('=', '');
  return 'header.$payload.signature';
}

void main() {
  late _MockSecureStorage storage;
  late SessionStore store;
  final values = <String, String>{};

  setUp(() {
    storage = _MockSecureStorage();
    store = SessionStore(storage);
    values.clear();
    when(() => storage.read(key: any(named: 'key'))).thenAnswer(
      (invocation) async => values[invocation.namedArguments[#key] as String],
    );
    when(() => storage.write(
      key: any(named: 'key'),
      value: any(named: 'value'),
    )).thenAnswer((invocation) async {
      values[invocation.namedArguments[#key] as String] =
          invocation.namedArguments[#value] as String;
    });
    when(() => storage.delete(key: any(named: 'key'))).thenAnswer((invocation) async {
      values.remove(invocation.namedArguments[#key] as String);
    });
  });

  test('persists rotated refresh token and derives tenant/object scope', () async {
    const rotatedRefreshToken = 'rotated-refresh-token';
    final accessToken = _jwt({'tid': 'TENANT-A', 'oid': 'EMPLOYEE-7'});

    await store.saveRefreshToken(rotatedRefreshToken);
    await store.saveIdentityScopeFromToken(accessToken);

    expect(await store.readRefreshToken(), rotatedRefreshToken);
    expect(await store.readIdentityScope(), 'tenant-a:employee-7');
  });

  test('rejects tokens without tenant and object identity claims', () async {
    final accessToken = _jwt({'sub': 'employee-7'});

    await expectLater(
      store.saveIdentityScopeFromToken(accessToken),
      throwsA(isA<StateError>()),
    );
    expect(await store.readIdentityScope(), isNull);
  });

  test('clears access, refresh, identity and branch session data', () async {
    await store.saveAccessToken('access-token');
    await store.saveRefreshToken('refresh-token');
    await store.saveIdToken('id-token');
    await store.saveIdentityScopeFromToken(
      _jwt({'tid': 'tenant-a', 'oid': 'employee-7'}),
    );
    await store.saveBranchSnapshot(
      id: 'branch-1',
      name: 'Main',
      code: 'MAIN',
      timeZoneId: 'Asia/Kolkata',
    );

    await store.clearSession();

    expect(await store.readAccessToken(), isNull);
    expect(await store.readRefreshToken(), isNull);
    expect(await store.readIdToken(), isNull);
    expect(await store.readIdentityScope(), isNull);
    expect(await store.readBranchId(), isNull);
    expect(await store.readBranchSnapshot(), isNull);
  });

  test('stores kiosk credentials scoped to branch and clears them', () async {
    await store.saveAttendanceKioskCredential(
      branchId: 'branch-1',
      deviceId: 'device-1',
      credential: 'one-time-secret',
    );

    expect(
      await store.readAnyAttendanceKioskCredential(),
      <String, String>{
        'branchId': 'branch-1',
        'deviceId': 'device-1',
        'credential': 'one-time-secret',
      },
    );
    expect(
      await store.readAttendanceKioskCredential(branchId: 'branch-1'),
      <String, String>{
        'deviceId': 'device-1',
        'credential': 'one-time-secret',
      },
    );
    expect(await store.readAttendanceKioskCredential(branchId: 'branch-2'), isNull);

    await store.clearAttendanceKioskCredential();
    expect(await store.readAttendanceKioskCredential(branchId: 'branch-1'), isNull);
  });


}