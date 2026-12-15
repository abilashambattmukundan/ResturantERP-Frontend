import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:dio/dio.dart';

import 'attendance_outbox_store.dart';

class AttendanceSyncService {
  AttendanceSyncService({
    required Dio dio,
    required AttendanceOutboxStore store,
    required void Function() onChanged,
  })  : _dio = dio,
        _store = store,
        _onChanged = onChanged;

  final Dio _dio;
  final AttendanceOutboxStore _store;
  final void Function() _onChanged;
  StreamSubscription<List<ConnectivityResult>>? _connectivitySubscription;
  bool _syncing = false;
  bool _syncAgain = false;
  bool _started = false;

  void start() {
    if (_started) return;
    _started = true;
    _connectivitySubscription =
        Connectivity().onConnectivityChanged.listen((results) {
      if (results.any((result) => result != ConnectivityResult.none)) {
        unawaited(syncPending());
      }
    });
    unawaited(syncPending());
  }

  Future<void> enqueueAndSync({
    required String branchId,
    required String action,
  }) async {
    await _store.enqueue(action, branchId: branchId);
    _onChanged();
    await syncPending(branchId: branchId);
  }

  Future<void> syncPending({String? branchId}) async {
    if (_syncing) {
      _syncAgain = true;
      return;
    }
    _syncing = true;
    try {
      while (true) {
        final events = await _store.pending(limit: 100, branchId: branchId);
        if (events.isEmpty) break;
        final resolvedBranch = branchId ?? events.first.branchId;
        if (resolvedBranch.isEmpty) break;
        final batchEvents = events.where((event) => event.branchId == resolvedBranch).toList(growable: false);
        if (batchEvents.isEmpty) break;
        final response = await _dio.post<Map<String, dynamic>>(
          '/api/v1/hrms/attendance/sync',
          queryParameters: <String, Object>{'branchId': resolvedBranch},
          data: <String, Object>{
            'events': batchEvents.map((event) => event.toSyncJson()).toList(),
          },
        );
        final outcomes = response.data?['outcomes'];
        if (outcomes is! List) {
          throw const FormatException('Attendance sync response is invalid.');
        }
        if (outcomes.length != batchEvents.length) break;
        for (final item in outcomes) {
          if (item is! Map) return;
          final eventId = item['eventId']?.toString();
          final outcome = item['outcome']?.toString();
          if (eventId == null || outcome == null ||
              !const {'accepted', 'rejected', 'conflict'}.contains(outcome)) return;
          await _store.applyOutcome(
            eventId,
            outcome,
            item['message']?.toString(),
          );
        }
        _onChanged();
        // A batch containing only conflicts/rejections is retained for review;
        // do not loop forever over the same non-pending events.
        if (outcomes.isEmpty) break;
      }
    } on DioException {
      // Network/server failure leaves every unacknowledged event pending.
    } on FormatException {
      // An invalid response is not an acknowledgement; preserve the outbox.
    } finally {
      _syncing = false;
      _onChanged();
      if (_syncAgain) {
        _syncAgain = false;
        unawaited(syncPending());
      }
    }
  }

  Future<void> dispose() async {
    await _connectivitySubscription?.cancel();
  }
}
