import 'package:flutter_test/flutter_test.dart';
import 'package:restaurant_erp_employee/src/features/attendance/attendance_outbox_store.dart';

void main() {
  group('AttendanceOutboxEvent', () {
    test('serializes a stable event identity and originating branch', () {
      final captured = DateTime.utc(2026, 12, 16, 8, 30);
      final event = AttendanceOutboxEvent(
        eventId: '8e1e3c36-7c7c-4cc4-98f7-12e9e3dd2b80',
        branchId: '7a2ed8f2-8a2f-4e13-a4a2-3e9e7f20a4f5',
        ownerScope: 'tenant-a:employee-a',
        action: 'punch-in',
        capturedAtUtc: captured,
        timezoneOffsetMinutes: 330,
        state: 'pending',
      );

      final payload = event.toSyncJson();
      expect(payload['eventId'], event.eventId);
      expect(payload['action'], 'punch-in');
      expect(payload['capturedAtUtc'], captured.toIso8601String());
      expect(payload['timezoneOffsetMinutes'], 330);
      expect(payload.containsKey('branchId'), isFalse);
    });

    test('serializes and restores per-event GPS evidence', () {
      final captured = DateTime.utc(2026, 12, 16, 8, 30);
      final event = AttendanceOutboxEvent(
        eventId: 'gps-event',
        branchId: 'branch-a',
        ownerScope: 'tenant-a:employee-a',
        action: 'punch-in',
        capturedAtUtc: captured,
        timezoneOffsetMinutes: 330,
        state: 'pending',
        latitude: 11.25,
        longitude: 75.78,
        accuracyMeters: 12,
        locationCapturedAtUtc: captured,
      );

      final payload = event.toSyncJson();
      expect(payload['latitude'], 11.25);
      expect(payload['longitude'], 75.78);
      expect(payload['accuracyMeters'], 12);
      expect(payload['locationCapturedAtUtc'], captured.toIso8601String());

      final restored = AttendanceOutboxEvent.fromRow(<String, Object?>{
        'event_id': 'gps-event',
        'branch_id': 'branch-a',
        'owner_scope': 'tenant-a:employee-a',
        'action': 'punch-in',
        'captured_at_utc': captured.toIso8601String(),
        'timezone_offset_minutes': 330,
        'state': 'pending',
        'message': null,
        'latitude': 11.25,
        'longitude': 75.78,
        'accuracy_meters': 12,
        'location_captured_at_utc': captured.toIso8601String(),
      });
      expect(restored.latitude, 11.25);
      expect(restored.longitude, 75.78);
      expect(restored.accuracyMeters, 12);
      expect(restored.locationCapturedAtUtc, captured);
    });

    test('restores durable rows with branch and conflict state', () {
      final event = AttendanceOutboxEvent.fromRow(<String, Object?>{
        'event_id': 'offline-event-1',
        'branch_id': 'branch-a',
        'owner_scope': 'tenant-a:employee-a',
        'action': 'punch-out',
        'captured_at_utc': '2026-12-16T08:30:00.000Z',
        'timezone_offset_minutes': 330,
        'state': 'conflict',
        'message': 'Attendance state changed.',
      });

      expect(event.eventId, 'offline-event-1');
      expect(event.branchId, 'branch-a');
      expect(event.ownerScope, 'tenant-a:employee-a');
      expect(event.action, 'punch-out');
      expect(event.state, 'conflict');
      expect(event.message, 'Attendance state changed.');
      expect(event.capturedAtUtc.isUtc, isTrue);
    });
  });
}
