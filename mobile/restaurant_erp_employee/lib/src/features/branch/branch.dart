import 'package:dio/dio.dart';

class EmployeeBranch {
  const EmployeeBranch({
    required this.id,
    required this.name,
    required this.code,
    required this.timeZoneId,
  });

  final String id;
  final String name;
  final String code;
  final String timeZoneId;

  factory EmployeeBranch.fromJson(Map<String, dynamic> json) {
    return EmployeeBranch(
      id: json['id'] as String,
      name: json['name'] as String,
      code: json['code'] as String,
      timeZoneId: json['timeZoneId'] as String,
    );
  }
}

class BranchRepository {
  const BranchRepository(this._dio);

  final Dio _dio;

  Future<List<EmployeeBranch>> getAvailableBranches() async {
    final response = await _dio.get<List<dynamic>>('/api/v1/hrms/branches');
    final rows = response.data ?? <dynamic>[];
    return rows
        .map((row) => EmployeeBranch.fromJson(row as Map<String, dynamic>))
        .toList(growable: false);
  }
}
