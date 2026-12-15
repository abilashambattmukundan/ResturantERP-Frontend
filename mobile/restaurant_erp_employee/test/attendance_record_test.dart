import 'package:flutter_test/flutter_test.dart';
import 'package:restaurant_erp_employee/src/features/attendance/attendance_record.dart';

void main() {
  group('AttendanceRecord.fromJson', () {
    test('parses server attendance response and UTC punch timestamps', () {
      final record = AttendanceRecord.fromJson(<String, dynamic>{
        'id': 'attendance-1',
        'workDate': '2026-12-15',
        'status': 'present',
        'punchInUtc': '2026-12-15T03:30:00Z',
        'punchOutUtc': null,
        'lateMinutes': 0,
        'earlyDepartureMinutes': 0,
        'overtimeMinutes': 0,
      });

      expect(record.id, 'attendance-1');
      expect(record.workDate, DateTime.parse('2026-12-15'));
      expect(record.status, 'present');
      expect(record.punchInUtc, DateTime.parse('2026-12-15T03:30:00Z'));
      expect(record.punchOutUtc, isNull);
    });

    test('defaults optional minute totals to zero', () {
      final record = AttendanceRecord.fromJson(<String, dynamic>{
        'id': 'attendance-2',
        'workDate': '2026-12-14',
        'status': 'absent',
      });

      expect(record.lateMinutes, 0);
      expect(record.earlyDepartureMinutes, 0);
      expect(record.overtimeMinutes, 0);
    });
  });
}
