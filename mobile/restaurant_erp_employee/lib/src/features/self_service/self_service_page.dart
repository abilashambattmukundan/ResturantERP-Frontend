import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import 'self_service_providers.dart';

class EmployeeSelfServicePage extends StatelessWidget {
  const EmployeeSelfServicePage({super.key, this.initialTab = 0});

  final int initialTab;

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 3,
      initialIndex: initialTab,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Employee services'),
          bottom: const TabBar(
            tabs: <Widget>[
              Tab(text: 'Shifts', icon: Icon(Icons.calendar_month_rounded)),
              Tab(text: 'Leave', icon: Icon(Icons.event_available_rounded)),
              Tab(text: 'Payslips', icon: Icon(Icons.receipt_long_rounded)),
            ],
          ),
        ),
        body: const TabBarView(
          children: <Widget>[
            _ShiftList(),
            _LeaveList(),
            _PayslipList(),
          ],
        ),
      ),
    );
  }
}

class _ShiftList extends ConsumerWidget {
  const _ShiftList();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final shifts = ref.watch(myShiftAssignmentsProvider);
    return shifts.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, stack) => _ErrorPanel(
        message: 'Could not load your shift roster.',
        onRetry: () => ref.invalidate(myShiftAssignmentsProvider),
      ),
      data: (rows) => rows.isEmpty
          ? const _EmptyPanel(
              title: 'No upcoming shifts',
              message: 'Your assigned shifts will appear here.',
            )
          : ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: rows.length,
              itemBuilder: (context, index) {
                final row = rows[index];
                final date = DateTime.parse(row['workDate'] as String);
                return Card(
                  child: ListTile(
                    leading: const CircleAvatar(
                      child: Icon(Icons.schedule_rounded),
                    ),
                    title: Text(row['name'] as String? ?? 'Assigned shift'),
                    subtitle: Text(
                      '${DateFormat.yMMMd().format(date)} • ${row['startTime']} – ${row['endTime']}',
                    ),
                    trailing: Text(row['code'] as String? ?? ''),
                  ),
                );
              },
            ),
    );
  }
}

class _LeaveList extends ConsumerWidget {
  const _LeaveList();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final requests = ref.watch(myLeaveRequestsProvider);
    final balances = ref.watch(myLeaveBalancesProvider);
    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(myLeaveRequestsProvider);
        ref.invalidate(myLeaveBalancesProvider);
      },
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: <Widget>[
          Text('Leave balance',
              style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 10),
          balances.when(
            loading: () => const LinearProgressIndicator(),
            error: (error, stack) => const Text('Leave balances unavailable.'),
            data: (rows) => rows.isEmpty
                ? const Text('No leave balances available.')
                : Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: rows
                        .map(
                          (row) => Chip(
                            label: Text(
                              '${row['name'] ?? row['code']}: ${row['remaining'] ?? 0} remaining',
                            ),
                          ),
                        )
                        .toList(growable: false),
                  ),
          ),
          const SizedBox(height: 24),
          Text('My requests',
              style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 10),
          requests.when(
            loading: () => const LinearProgressIndicator(),
            error: (error, stack) => const Text('Leave requests unavailable.'),
            data: (rows) => rows.isEmpty
                ? const Text('You have no leave requests.')
                : Column(
                    children: rows.map((row) {
                      final from = DateTime.parse(row['fromDate'] as String);
                      final to = DateTime.parse(row['toDate'] as String);
                      return Card(
                        child: ListTile(
                          title: Text(row['leaveType'] as String? ?? 'Leave'),
                          subtitle: Text(
                            '${DateFormat.yMMMd().format(from)} – ${DateFormat.yMMMd().format(to)} • ${row['days']} day(s)',
                          ),
                          trailing: Text(row['status'] as String? ?? ''),
                        ),
                      );
                    }).toList(growable: false),
                  ),
          ),
        ],
      ),
    );
  }
}

class _PayslipList extends ConsumerWidget {
  const _PayslipList();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final payslips = ref.watch(myPayslipsProvider);
    return payslips.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, stack) => _ErrorPanel(
        message: 'Could not load approved payslips.',
        onRetry: () => ref.invalidate(myPayslipsProvider),
      ),
      data: (rows) => rows.isEmpty
          ? const _EmptyPanel(
              title: 'No payslips available',
              message: 'Approved payroll payslips will appear here.',
            )
          : ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: rows.length,
              itemBuilder: (context, index) {
                final row = rows[index];
                final month = row['month'] as int? ?? 1;
                final year = row['year'] as int? ?? DateTime.now().year;
                final currency = row['currencyCode'] as String? ?? '';
                final net = row['net'] ?? 0;
                return Card(
                  child: ListTile(
                    leading: const CircleAvatar(
                      child: Icon(Icons.receipt_long_rounded),
                    ),
                    title: Text(DateFormat.yMMMM().format(DateTime(year, month))),
                    subtitle: Text('Status: ${row['status'] ?? 'Approved'}'),
                    trailing: Text('$currency $net'),
                  ),
                );
              },
            ),
    );
  }
}

class _ErrorPanel extends StatelessWidget {
  const _ErrorPanel({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Text(message),
          TextButton(onPressed: onRetry, child: const Text('Retry')),
        ],
      ),
    );
  }
}

class _EmptyPanel extends StatelessWidget {
  const _EmptyPanel({required this.title, required this.message});

  final String title;
  final String message;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            const Icon(Icons.inbox_outlined, size: 42),
            const SizedBox(height: 12),
            Text(title, style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 6),
            Text(message, textAlign: TextAlign.center),
          ],
        ),
      ),
    );
  }
}
