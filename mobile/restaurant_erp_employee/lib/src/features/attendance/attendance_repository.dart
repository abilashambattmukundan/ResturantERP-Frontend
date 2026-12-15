import 'package:dio/dio.dart';

import 'attendance_record.dart';
import 'attendance_correction_request.dart';

class AttendanceRepository {
  const AttendanceRepository(this._dio);

  final Dio _dio;

  Future<List<AttendanceRecord>> getMyAttendance({
    required String branchId,
    DateTime? from,
    DateTime? to,
  }) async {
    final response = await _dio.get<List<dynamic>>(
      '/api/v1/hrms/my/attendance',
      queryParameters: <String, Object>{
        'branchId': branchId,
        if (from != null) 'from': _dateOnly(from),
        if (to != null) 'to': _dateOnly(to),
      },
    );
    final rows = response.data ?? <dynamic>[];
    return rows
        .map((row) => AttendanceRecord.fromJson(row as Map<String, dynamic>))
        .toList(growable: false);
  }


  Future<List<AttendanceCorrectionRequest>> getMyCorrectionRequests({
    required String branchId,
  }) async {
    final response = await _dio.get<List<dynamic>>(
      '/api/v1/hrms/my/attendance-correction-requests',
      queryParameters: <String, Object>{'branchId': branchId},
    );
    return (response.data ?? <dynamic>[])
        .map((row) => AttendanceCorrectionRequest.fromJson(
              row as Map<String, dynamic>,
            ))
        .toList(growable: false);
  }

  Future<void> createCorrectionRequest({
    required String branchId,
    required String attendanceId,
    required String status,
    required DateTime? punchInUtc,
    required DateTime? punchOutUtc,
    required String reason,
  }) async {
    await _dio.post<void>(
      '/api/v1/hrms/my/attendance-correction-requests',
      queryParameters: <String, Object>{'branchId': branchId},
      data: <String, Object?>{
        'attendanceId': attendanceId,
        'status': status,
        'punchInUtc': punchInUtc?.toUtc().toIso8601String(),
        'punchOutUtc': punchOutUtc?.toUtc().toIso8601String(),
        'reason': reason,
      },
    );
  }

  Future<void> cancelCorrectionRequest({
    required String branchId,
    required String requestId,
  }) async {
    await _dio.post<void>(
      '/api/v1/hrms/my/attendance-correction-requests/$requestId/cancel',
      queryParameters: <String, Object>{'branchId': branchId},
    );
  }

  String _dateOnly(DateTime value) {
    final date = value.toLocal();
    final month = date.month.toString().padLeft(2, '0');
    final day = date.day.toString().padLeft(2, '0');
    return '${date.year}-$month-$day';
  }
}
