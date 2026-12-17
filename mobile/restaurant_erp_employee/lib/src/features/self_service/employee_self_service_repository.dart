import 'package:dio/dio.dart';

class EmployeeSelfServiceRepository {
  const EmployeeSelfServiceRepository(this._dio);

  final Dio _dio;

  Future<Map<String, dynamic>> getMyProfile(String branchId) async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/api/v1/hrms/my/profile',
      queryParameters: <String, Object>{'branchId': branchId},
    );
    return response.data ?? <String, dynamic>{};
  }

  Future<List<Map<String, dynamic>>> getMyShifts(
    String branchId, {
    DateTime? from,
    DateTime? to,
  }) {
    return _getRows(
      '/api/v1/hrms/my/shifts',
      branchId,
      from: from,
      to: to,
    );
  }

  Future<List<Map<String, dynamic>>> getMyLeaveRequests(
    String branchId, {
    String? status,
  }) {
    return _getRows(
      '/api/v1/hrms/my/leave-requests',
      branchId,
      extra: <String, Object>{
        if (status != null && status.isNotEmpty) 'status': status,
      },
    );
  }

  Future<List<Map<String, dynamic>>> getMyLeaveBalances(
    String branchId, {
    int? year,
  }) {
    return _getRows(
      '/api/v1/hrms/my/leave-balances',
      branchId,
      extra: <String, Object>{
        if (year != null) 'year': year,
      },
    );
  }

  Future<List<Map<String, dynamic>>> getLeaveTypes(String branchId) {
    return _getRows('/api/v1/hrms/leave-types', branchId);
  }

  Future<List<Map<String, dynamic>>> getMyPayslips(
    String branchId, {
    int? year,
  }) {
    return _getRows(
      '/api/v1/hrms/my/payslips',
      branchId,
      extra: <String, Object>{
        if (year != null) 'year': year,
      },
    );
  }

  Future<List<Map<String, dynamic>>> getMyPayments(
    String branchId, {
    int? year,
  }) {
    return _getRows(
      '/api/v1/hrms/my/payments',
      branchId,
      extra: <String, Object>{
        if (year != null) 'year': year,
      },
    );
  }

  Future<void> createLeaveRequest({
    required String branchId,
    required String employeeId,
    required String leaveTypeId,
    required DateTime fromDate,
    required DateTime toDate,
    required double days,
    required String reason,
  }) async {
    await _dio.post<void>(
      '/api/v1/hrms/leave-requests',
      queryParameters: <String, Object>{'branchId': branchId},
      data: <String, Object>{
        'employeeId': employeeId,
        'leaveTypeId': leaveTypeId,
        'fromDate': _dateOnly(fromDate),
        'toDate': _dateOnly(toDate),
        'days': days,
        'reason': reason,
      },
    );
  }

  Future<void> cancelLeaveRequest({
    required String branchId,
    required String requestId,
  }) async {
    await _dio.post<void>(
      '/api/v1/hrms/my/leave-requests/$requestId/cancel',
      queryParameters: <String, Object>{'branchId': branchId},
    );
  }

  Future<List<Map<String, dynamic>>> _getRows(
    String path,
    String branchId, {
    DateTime? from,
    DateTime? to,
    Map<String, Object> extra = const <String, Object>{},
  }) async {
    final response = await _dio.get<List<dynamic>>(
      path,
      queryParameters: <String, Object>{
        'branchId': branchId,
        if (from != null) 'from': _dateOnly(from),
        if (to != null) 'to': _dateOnly(to),
        ...extra,
      },
    );
    return (response.data ?? <dynamic>[])
        .map((row) => Map<String, dynamic>.from(row as Map))
        .toList(growable: false);
  }

  String _dateOnly(DateTime value) {
    final date = value.toLocal();
    final month = date.month.toString().padLeft(2, '0');
    final day = date.day.toString().padLeft(2, '0');
    return '${date.year}-$month-$day';
  }
}
