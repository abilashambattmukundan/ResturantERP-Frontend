import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

final sessionStoreProvider = Provider<SessionStore>(
  (ref) => SessionStore(const FlutterSecureStorage()),
);

class SessionStore {
  SessionStore(this._storage);

  final FlutterSecureStorage _storage;

  static const String _accessTokenKey = 'employee_access_token';
  static const String _refreshTokenKey = 'employee_refresh_token';
  static const String _branchIdKey = 'employee_selected_branch_id';

  Future<String?> readAccessToken() => _storage.read(key: _accessTokenKey);

  Future<void> saveAccessToken(String token) =>
      _storage.write(key: _accessTokenKey, value: token);

  Future<String?> readRefreshToken() => _storage.read(key: _refreshTokenKey);

  Future<void> saveRefreshToken(String token) =>
      _storage.write(key: _refreshTokenKey, value: token);

  Future<void> clearAccessToken() => _storage.delete(key: _accessTokenKey);

  Future<String?> readBranchId() => _storage.read(key: _branchIdKey);

  Future<void> saveBranchId(String branchId) =>
      _storage.write(key: _branchIdKey, value: branchId);

  Future<void> clearBranchId() => _storage.delete(key: _branchIdKey);

  Future<void> clearSession() async {
    await _storage.delete(key: _accessTokenKey);
    await _storage.delete(key: _refreshTokenKey);
    await _storage.delete(key: _branchIdKey);
  }
}
