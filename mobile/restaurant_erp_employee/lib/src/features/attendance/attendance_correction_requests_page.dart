import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import 'attendance_providers.dart';

class AttendanceCorrectionRequestsPage extends ConsumerWidget {
  const AttendanceCorrectionRequestsPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final requests = ref.watch(myAttendanceCorrectionRequestsProvider);
    final actions = ref.watch(attendanceActionsProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Correction requests')),
      body: SafeArea(
        child: requests.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (error, stack) => Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                const Text('Unable to load correction requests.'),
                TextButton(
                  onPressed: () => ref.invalidate(myAttendanceCorrectionRequestsProvider),
                  child: const Text('Try again'),
                ),
              ],
            ),
          ),
          data: (items) => items.isEmpty
              ? const Center(child: Text('You have no attendance correction requests.'))
              : RefreshIndicator(
                  onRefresh: () async => ref.invalidate(myAttendanceCorrectionRequestsProvider),
                  child: ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: items.length,
                    separatorBuilder: (context, index) => const SizedBox(height: 10),
                    itemBuilder: (context, index) {
                      final item = items[index];
                      final pending = item.status.toLowerCase() == 'pending';
                      return Card(
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: <Widget>[
                              Row(
                                children: <Widget>[
                                  Expanded(
                                    child: Text(
                                      'Attendance correction',
                                      style: Theme.of(context).textTheme.titleMedium,
                                    ),
                                  ),
                                  Chip(label: Text(item.status)),
                                ],
                              ),
                              Text('Reason: ${item.reason}'),
                              const SizedBox(height: 6),
                              Text('Submitted: ${DateFormat.yMMMd().add_jm().format(item.requestedAtUtc.toLocal())}'),
                              if (item.decisionNote != null && item.decisionNote!.isNotEmpty) ...<Widget>[
                                const SizedBox(height: 6),
                                Text('Manager note: ${item.decisionNote}'),
                              ],
                              if (pending) ...<Widget>[
                                const SizedBox(height: 10),
                                Align(
                                  alignment: Alignment.centerRight,
                                  child: TextButton(
                                    onPressed: actions.isLoading
                                        ? null
                                        : () async {
                                            try {
                                              await ref.read(attendanceActionsProvider.notifier)
                                                  .cancelCorrectionRequest(item.id);
                                            } catch (_) {
                                              if (context.mounted) {
                                                ScaffoldMessenger.of(context).showSnackBar(
                                                  const SnackBar(content: Text('Could not cancel the request.')),
                                                );
                                              }
                                            }
                                          },
                                    child: const Text('Cancel request'),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
        ),
      ),
    );
  }
}
