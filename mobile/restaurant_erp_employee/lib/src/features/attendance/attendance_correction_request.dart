class AttendanceCorrectionRequest {
  const AttendanceCorrectionRequest({
    required this.id,
    required this.attendanceId,
    required this.status,
    required this.reason,
    required this.requestedAtUtc,
    this.decisionNote,
    this.decidedAtUtc,
  });

  final String id;
  final String attendanceId;
  final String status;
  final String reason;
  final String? decisionNote;
  final DateTime requestedAtUtc;
  final DateTime? decidedAtUtc;

  factory AttendanceCorrectionRequest.fromJson(Map<String, dynamic> json) {
    return AttendanceCorrectionRequest(
      id: json['id'] as String,
      attendanceId: json['attendanceId'] as String,
      status: json['status'] as String,
      reason: json['reason'] as String,
      decisionNote: json['decisionNote'] as String?,
      requestedAtUtc: DateTime.parse(json['requestedAtUtc'] as String).toUtc(),
      decidedAtUtc: json['decidedAtUtc'] == null
          ? null
          : DateTime.parse(json['decidedAtUtc'] as String).toUtc(),
    );
  }
}
