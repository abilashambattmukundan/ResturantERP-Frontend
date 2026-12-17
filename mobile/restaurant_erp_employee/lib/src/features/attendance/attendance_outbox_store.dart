import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:sqflite_sqlcipher/sqflite.dart';
import 'package:uuid/uuid.dart';

class AttendanceOutboxEvent {
  const AttendanceOutboxEvent({
    required this.eventId,
    required this.branchId,
    required this.ownerScope,
    required this.action,
    required this.capturedAtUtc,
    required this.timezoneOffsetMinutes,
    required this.state,
    this.message,
    this.latitude,
    this.longitude,
    this.accuracyMeters,
    this.locationCapturedAtUtc,
  });

  final String eventId;
  final String branchId;
  final String ownerScope;
  final String action;
  final DateTime capturedAtUtc;
  final int timezoneOffsetMinutes;
  final String state;
  final String? message;
  final double? latitude;
  final double? longitude;
  final int? accuracyMeters;
  final DateTime? locationCapturedAtUtc;

  Map<String, Object?> toSyncJson() => <String, Object?>{
        'eventId': eventId,
        'action': action,
        'capturedAtUtc': capturedAtUtc.toIso8601String(),
        'timezoneOffsetMinutes': timezoneOffsetMinutes,
        'latitude': latitude,
        'longitude': longitude,
        'accuracyMeters': accuracyMeters,
        'locationCapturedAtUtc': locationCapturedAtUtc?.toUtc().toIso8601String(),
      };

  factory AttendanceOutboxEvent.fromRow(Map<String, Object?> row) =>
      AttendanceOutboxEvent(
        eventId: row['event_id']! as String,
        branchId: row['branch_id']! as String,
        ownerScope: row['owner_scope']! as String,
        action: row['action']! as String,
        capturedAtUtc: DateTime.parse(row['captured_at_utc']! as String).toUtc(),
        timezoneOffsetMinutes: row['timezone_offset_minutes']! as int,
        state: row['state']! as String,
        message: row['message'] as String?,
        latitude: (row['latitude'] as num?)?.toDouble(),
        longitude: (row['longitude'] as num?)?.toDouble(),
        accuracyMeters: row['accuracy_meters'] as int?,
        locationCapturedAtUtc: row['location_captured_at_utc'] == null
            ? null
            : DateTime.parse(row['location_captured_at_utc']! as String).toUtc(),
      );
}

/// SQLCipher-backed durable outbox. The database key is stored only in the
/// platform secure-storage facility; attendance events never contain tokens.
class AttendanceOutboxStore {
  AttendanceOutboxStore(this._secureStorage);

  final FlutterSecureStorage _secureStorage;
  Database? _database;
  Future<Database>? _databaseFuture;

  Future<Database> get database async {
    if (_database != null) return _database!;
    if (_databaseFuture != null) return _databaseFuture!;
    final opening = _openDatabase();
    _databaseFuture = opening;
    try {
      return await opening;
    } catch (_) {
      _databaseFuture = null;
      rethrow;
    }
  }

  Future<Database> _openDatabase() async {
    const keyName = 'attendance_outbox_sqlcipher_key';
    var key = await _secureStorage.read(key: keyName);
    if (key == null) {
      key = const Uuid().v4() + const Uuid().v4();
      await _secureStorage.write(key: keyName, value: key);
    }
    final directory = await getApplicationSupportDirectory();
    final path = p.join(directory.path, 'attendance_outbox.db');
    _database = await openDatabase(
      path,
      password: key,
      version: 4,
      onCreate: (db, version) async {
        await db.execute('''
          CREATE TABLE attendance_outbox (
            event_id TEXT PRIMARY KEY NOT NULL,
            branch_id TEXT NOT NULL,
            owner_scope TEXT NOT NULL,
            action TEXT NOT NULL CHECK(action IN ('punch-in', 'punch-out')),
            captured_at_utc TEXT NOT NULL,
            timezone_offset_minutes INTEGER NOT NULL,
            latitude REAL NULL,
            longitude REAL NULL,
            accuracy_meters INTEGER NULL,
            location_captured_at_utc TEXT NULL,
            state TEXT NOT NULL CHECK(state IN ('pending', 'conflict', 'rejected')),
            message TEXT NULL,
            created_at_utc TEXT NOT NULL
          )
        ''');
        await db.execute(
          'CREATE INDEX ix_attendance_outbox_state_created '
          'ON attendance_outbox(state, created_at_utc)',
        );
      },
      onUpgrade: (db, oldVersion, newVersion) async {
        if (oldVersion < 2) {
          await db.execute(
            "ALTER TABLE attendance_outbox ADD COLUMN branch_id TEXT NOT NULL DEFAULT ''",
          );
          await db.execute(
            "UPDATE attendance_outbox SET state = 'rejected', message = 'Branch context unavailable; create a new punch.' WHERE branch_id = '' AND state = 'pending'",
          );
        }
        if (oldVersion < 3) {
          await db.execute(
            "ALTER TABLE attendance_outbox ADD COLUMN owner_scope TEXT NOT NULL DEFAULT ''",
          );
          await db.execute(
            "UPDATE attendance_outbox SET state = 'rejected', message = 'Identity context unavailable; sign in and create a new punch.' WHERE owner_scope = '' AND state = 'pending'",
          );
        }
        if (oldVersion < 4) {
          await db.execute('ALTER TABLE attendance_outbox ADD COLUMN latitude REAL NULL');
          await db.execute('ALTER TABLE attendance_outbox ADD COLUMN longitude REAL NULL');
          await db.execute('ALTER TABLE attendance_outbox ADD COLUMN accuracy_meters INTEGER NULL');
          await db.execute('ALTER TABLE attendance_outbox ADD COLUMN location_captured_at_utc TEXT NULL');
        }
      },
    );
    return _database!;
  }

  Future<AttendanceOutboxEvent> enqueue(String action, {required String branchId, required String ownerScope, double? latitude, double? longitude, int? accuracyMeters, DateTime? locationCapturedAtUtc}) async {
    if (branchId.isEmpty) throw ArgumentError.value(branchId, 'branchId');
    if (ownerScope.isEmpty) throw ArgumentError.value(ownerScope, 'ownerScope');
    if (action != 'punch-in' && action != 'punch-out') {
      throw ArgumentError.value(action, 'action');
    }
    final now = DateTime.now();
    final event = AttendanceOutboxEvent(
      eventId: const Uuid().v4(),
      branchId: branchId,
      ownerScope: ownerScope,
      action: action,
      capturedAtUtc: now.toUtc(),
      timezoneOffsetMinutes: now.timeZoneOffset.inMinutes,
      state: 'pending',
      latitude: latitude,
      longitude: longitude,
      accuracyMeters: accuracyMeters,
      locationCapturedAtUtc: locationCapturedAtUtc?.toUtc(),
    );
    final db = await database;
    await db.insert('attendance_outbox', <String, Object?>{
      'event_id': event.eventId,
      'branch_id': event.branchId,
      'owner_scope': event.ownerScope,
      'action': event.action,
      'captured_at_utc': event.capturedAtUtc.toIso8601String(),
      'timezone_offset_minutes': event.timezoneOffsetMinutes,
      'latitude': event.latitude,
      'longitude': event.longitude,
      'accuracy_meters': event.accuracyMeters,
      'location_captured_at_utc': event.locationCapturedAtUtc?.toIso8601String(),
      'state': 'pending',
      'created_at_utc': DateTime.now().toUtc().toIso8601String(),
    });
    return event;
  }

  Future<List<AttendanceOutboxEvent>> pending({int limit = 100, required String ownerScope, String? branchId}) async {
    final rows = await (await database).query(
      'attendance_outbox',
      where: branchId == null
          ? "state = 'pending' AND owner_scope = ?"
          : "state = 'pending' AND owner_scope = ? AND branch_id = ?",
      whereArgs: branchId == null
          ? <Object?>[ownerScope]
          : <Object?>[ownerScope, branchId],
      orderBy: 'created_at_utc ASC',
      limit: limit,
    );
    return rows.map(AttendanceOutboxEvent.fromRow).toList(growable: false);
  }

  Future<List<AttendanceOutboxEvent>> all({required String ownerScope}) async {
    final rows = await (await database).query(
      'attendance_outbox',
      where: 'owner_scope = ?',
      whereArgs: <Object?>[ownerScope],
      orderBy: 'created_at_utc DESC',
      limit: 100,
    );
    return rows.map(AttendanceOutboxEvent.fromRow).toList(growable: false);
  }

  Future<void> applyOutcome(String eventId, String outcome, String? message) async {
    final db = await database;
    if (outcome == 'accepted') {
      await db.delete('attendance_outbox', where: 'event_id = ?', whereArgs: [eventId]);
      return;
    }
    if (outcome != 'conflict' && outcome != 'rejected') return;
    await db.update(
      'attendance_outbox',
      <String, Object?>{'state': outcome, 'message': message},
      where: 'event_id = ?',
      whereArgs: [eventId],
    );
  }

  Future<void> saveLastKnownOpen(String branchId, bool isOpen) =>
      _secureStorage.write(
        key: 'attendance_last_known_open_$branchId',
        value: isOpen ? 'true' : 'false',
      );

  Future<bool> readLastKnownOpen(String branchId) async =>
      await _secureStorage.read(key: 'attendance_last_known_open_$branchId') == 'true';

  Future<void> retry(String eventId) async {
    await (await database).update(
      'attendance_outbox',
      <String, Object?>{'state': 'pending', 'message': null},
      where: 'event_id = ? AND state IN (?, ?)',
      whereArgs: [eventId, 'conflict', 'rejected'],
    );
  }

  Future<void> close() async {
    final opening = _databaseFuture;
    if (opening != null) {
      try {
        final db = await opening;
        await db.close();
      } catch (_) {
        // An unopened database has nothing to close.
      }
    }
    _database = null;
    _databaseFuture = null;
  }
}
