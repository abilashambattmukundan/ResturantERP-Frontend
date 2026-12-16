import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:uuid/uuid.dart';

final sessionStoreProvider = Provider<SessionStore>(
  (ref) => SessionStore(const FlutterSecureStorage()),
);

class SessionStore {
  SessionStore(this._storage);

  final FlutterSecureStorage _storage;

  static const String _accessTokenKey = 'employee_access_token';
  static const String _refreshTokenKey = 'employee_refresh_token';
  static const String _idTokenKey = 'employee_id_token';
  static const String _branchIdKey = 'employee_selected_branch_id';
  static const String _identityScopeKey = 'employee_identity_scope';
  static const String _branchNameKey = 'employee_selected_branch_name';
  static const String _branchCodeKey = 'employee_selected_branch_code';
  static const String _branchTimeZoneKey = 'employee_selected_branch_timezone';
  static const String _punchInRequestIdKey = 'employee_punch_in_request_id';
  static const String _punchOutRequestIdKey = 'employee_punch_out_request_id';
  static const String _kioskDeviceIdKey = 'attendance_kiosk_device_id';
  static const String _kioskCredentialKey = 'attendance_kiosk_credential';
  static const String _kioskBranchIdKey = 'attendance_kiosk_branch_id';

  Future<String?> readAccessToken() => _storage.read(key: _accessTokenKey);

  Future<void> saveAccessToken(String token) =>
      _storage.write(key: _accessTokenKey, value: token);

  Future<String?> readRefreshToken() => _storage.read(key: _refreshTokenKey);

  Future<void> saveRefreshToken(String token) =>
      _storage.write(key: _refreshTokenKey, value: token);

  Future<String?> readIdToken() => _storage.read(key: _idTokenKey);

  Future<void> saveIdToken(String token) =>
      _storage.write(key: _idTokenKey, value: token);

  Future<void> saveIdentityScopeFromToken(String accessToken) async {
    // This decoded claim is only a local outbox partition key. The API still
    // validates the signed bearer token and resolves identity server-side.
    final parts = accessToken.split('.');
    if (parts.length != 3) {
      throw StateError('The access token is not a valid JWT.');
    }
    final payload = jsonDecode(
      utf8.decode(base64Url.decode(base64Url.normalize(parts[1]))),
    );
    if (payload is! Map<String, dynamic>) {
      throw StateError('The access token does not contain identity claims.');
    }
    final tenantId = payload['tid']?.toString();
    final objectId = payload['oid']?.toString();
    if (tenantId == null || objectId == null ||
        tenantId.isEmpty || objectId.isEmpty) {
      throw StateError('The access token is missing tenant/object identity claims.');
    }
    await _storage.write(
      key: _identityScopeKey,
      value: '${tenantId.toLowerCase()}:${objectId.toLowerCase()}',
    );
  }

  Future<String?> readIdentityScope() =>
      _storage.read(key: _identityScopeKey);

  Future<void> clearAccessToken() => _storage.delete(key: _accessTokenKey);

  Future<String?> readBranchId() => _storage.read(key: _branchIdKey);

  Future<void> saveBranchId(String branchId) =>
      _storage.write(key: _branchIdKey, value: branchId);

  Future<void> saveBranchSnapshot({
    required String id,
    required String name,
    required String code,
    required String timeZoneId,
  }) async {
    await _storage.write(key: _branchIdKey, value: id);
    await _storage.write(key: _branchNameKey, value: name);
    await _storage.write(key: _branchCodeKey, value: code);
    await _storage.write(key: _branchTimeZoneKey, value: timeZoneId);
  }

  Future<Map<String, String>?> readBranchSnapshot() async {
    final id = await _storage.read(key: _branchIdKey);
    final name = await _storage.read(key: _branchNameKey);
    final code = await _storage.read(key: _branchCodeKey);
    final timeZoneId = await _storage.read(key: _branchTimeZoneKey);
    if (id == null || name == null || code == null || timeZoneId == null) {
      return null;
    }
    return <String, String>{
      'id': id,
      'name': name,
      'code': code,
      'timeZoneId': timeZoneId,
    };
  }

  Future<void> clearBranchId() async {
    await _storage.delete(key: _branchIdKey);
    await _storage.delete(key: _branchNameKey);
    await _storage.delete(key: _branchCodeKey);
    await _storage.delete(key: _branchTimeZoneKey);
  }

  Future<String> getOrCreateAttendanceRequestId({required bool punchIn}) async {
    final key = punchIn ? _punchInRequestIdKey : _punchOutRequestIdKey;
    final existing = await _storage.read(key: key);
    if (existing != null && existing.isNotEmpty) return existing;

    final requestId = const Uuid().v4();
    await _storage.write(key: key, value: requestId);
    return requestId;
  }

  Future<void> clearAttendanceRequestId({required bool punchIn}) =>
      _storage.delete(
        key: punchIn ? _punchInRequestIdKey : _punchOutRequestIdKey,
      );

  Future<void> saveAttendanceLocationRequirement(String branchId, bool required) async {
    await _storage.write(
      key: 'attendance_location_required_$branchId',
      value: required ? 'true' : 'false',
    );
    await _storage.write(
      key: 'attendance_location_requirement_checked_$branchId',
      value: DateTime.now().toUtc().toIso8601String(),
    );
  }

  Future<bool?> readAttendanceLocationRequirement(String branchId) async {
    final value = await _storage.read(key: 'attendance_location_required_$branchId');
    final checkedAt = await _storage.read(
      key: 'attendance_location_requirement_checked_$branchId',
    );
    if (value == null || checkedAt == null) return null;
    final checked = DateTime.tryParse(checkedAt)?.toUtc();
    if (checked == null || DateTime.now().toUtc().difference(checked) > const Duration(hours: 24)) {
      return null;
    }
    if (value == 'true') return true;
    if (value == 'false') return false;
    return null;
  }

  Future<void> saveAttendanceKioskCredential({
    required String branchId,
    required String deviceId,
    required String credential,
  }) async {
    await _storage.write(key: _kioskBranchIdKey, value: branchId);
    await _storage.write(key: _kioskDeviceIdKey, value: deviceId);
    await _storage.write(key: _kioskCredentialKey, value: credential);
  }

  Future<Map<String, String>?> readAttendanceKioskCredential({
    required String branchId,
  }) async {
    final savedBranchId = await _storage.read(key: _kioskBranchIdKey);
    final deviceId = await _storage.read(key: _kioskDeviceIdKey);
    final credential = await _storage.read(key: _kioskCredentialKey);
    if (savedBranchId != branchId || deviceId == null || deviceId.isEmpty ||
        credential == null || credential.isEmpty) return null;
    return <String, String>{'deviceId': deviceId, 'credential': credential};
  }

  Future<Map<String, String>?> readAnyAttendanceKioskCredential() async {
    final branchId = await _storage.read(key: _kioskBranchIdKey);
    final deviceId = await _storage.read(key: _kioskDeviceIdKey);
    final credential = await _storage.read(key: _kioskCredentialKey);
    if (branchId == null || branchId.isEmpty || deviceId == null ||
        deviceId.isEmpty || credential == null || credential.isEmpty) {
      return null;
    }
    return <String, String>{
      'branchId': branchId,
      'deviceId': deviceId,
      'credential': credential,
    };
  }

  Future<void> clearAttendanceKioskCredential() async {
    await _storage.delete(key: _kioskBranchIdKey);
    await _storage.delete(key: _kioskDeviceIdKey);
    await _storage.delete(key: _kioskCredentialKey);
  }

  Future<void> clearSession() async {
    await _storage.delete(key: _accessTokenKey);
    await _storage.delete(key: _refreshTokenKey);
    await _storage.delete(key: _idTokenKey);
    await _storage.delete(key: _identityScopeKey);
    await clearBranchId();
  }
}
