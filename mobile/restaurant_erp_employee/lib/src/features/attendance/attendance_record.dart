class AttendanceRecord {
  const AttendanceRecord({
    required this.id,
    required this.workDate,
    required this.status,
    required this.lateMinutes,
    required this.earlyDepartureMinutes,
    required this.overtimeMinutes,
    this.punchInUtc,
    this.punchOutUtc,
  });

  final String id;
  final DateTime workDate;
  final String status;
  final int lateMinutes;
  final int earlyDepartureMinutes;
  final int overtimeMinutes;
  final DateTime? punchInUtc;
  final DateTime? punchOutUtc;

  factory AttendanceRecord.fromJson(Map<String, dynamic> json) {
    return AttendanceRecord(
      id: json['id'] as String,
      workDate: DateTime.parse(json['workDate'] as String),
      status: json['status'] as String,
      lateMinutes: json['lateMinutes'] as int? ?? 0,
      earlyDepartureMinutes: json['earlyDepartureMinutes'] as int? ?? 0,
      overtimeMinutes: json['overtimeMinutes'] as int? ?? 0,
      punchInUtc: _parseDate(json['punchInUtc']),
      punchOutUtc: _parseDate(json['punchOutUtc']),
    );
  }

  static DateTime? _parseDate(Object? value) {
    if (value is! String || value.isEmpty) return null;
    return DateTime.parse(value).toUtc();
  }
}
