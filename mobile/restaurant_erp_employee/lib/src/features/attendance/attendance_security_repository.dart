import 'package:dio/dio.dart';

class AttendanceSecurityRepository {
  const AttendanceSecurityRepository(this._dio);
  final Dio _dio;

  Future<Map<String, dynamic>> createQrChallenge({required String branchId, required String deviceId}) async {
    final r = await _dio.post<Map<String, dynamic>>('/api/v1/hrms/my/attendance/qr-challenges',
      queryParameters: <String, Object>{'branchId': branchId}, data: <String, Object>{'deviceId': deviceId});
    if (r.data == null) throw StateError('Empty QR challenge response.');
    return r.data!;
  }

  Future<Map<String, dynamic>> enrollDevice({required String branchId, required String name}) async {
    final r = await _dio.post<Map<String, dynamic>>('/api/v1/hrms/attendance/devices',
      queryParameters: <String, Object>{'branchId': branchId}, data: <String, Object>{'name': name});
    if (r.data == null) throw StateError('Empty device enrollment response.');
    return r.data!;
  }

  Future<Map<String, dynamic>> rotateDevice({required String branchId, required String deviceId}) async {
    final r = await _dio.post<Map<String, dynamic>>('/api/v1/hrms/attendance/devices/' + deviceId + '/rotate',
      queryParameters: <String, Object>{'branchId': branchId});
    if (r.data == null) throw StateError('Empty credential rotation response.');
    return r.data!;
  }

  Future<void> revokeDevice({required String branchId, required String deviceId}) async {
    await _dio.delete<void>('/api/v1/hrms/attendance/devices/' + deviceId,
      queryParameters: <String, Object>{'branchId': branchId});
  }

  Future<Map<String, dynamic>> redeemQrChallenge({required String branchId, required String deviceId,
    required String token, required String credential}) async {
    final r = await _dio.post<Map<String, dynamic>>(
      '/api/v1/hrms/attendance/kiosk/' + branchId + '/devices/' + deviceId + '/qr/redeem',
      data: <String, Object>{'token': token},
      options: Options(headers: <String, Object>{'X-Kiosk-Credential': credential}));
    if (r.data == null) throw StateError('Empty QR redemption response.');
    return r.data!;
  }

  Future<void> setPin({required String branchId, required String pin, String? currentPin}) async {
    await _dio.put<void>('/api/v1/hrms/my/attendance-pin',
      queryParameters: <String, Object>{'branchId': branchId},
      data: <String, Object>{'pin': pin, if (currentPin != null && currentPin.isNotEmpty) 'currentPin': currentPin});
  }

  Future<void> verifyPin({required String branchId, required String pin}) async {
    await _dio.post<void>('/api/v1/hrms/my/attendance-pin/verify',
      queryParameters: <String, Object>{'branchId': branchId}, data: <String, Object>{'pin': pin});
  }
}
