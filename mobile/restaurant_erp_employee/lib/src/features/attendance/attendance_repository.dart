import 'package:dio/dio.dart';

import 'attendance_record.dart';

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

  String _dateOnly(DateTime value) {
    final date = value.toLocal();
    final month = date.month.toString().padLeft(2, '0');
    final day = date.day.toString().padLeft(2, '0');
    return '${date.year}-$month-$day';
  }
}
