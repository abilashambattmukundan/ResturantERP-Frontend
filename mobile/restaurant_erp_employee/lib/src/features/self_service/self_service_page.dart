import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../branch/branch_providers.dart';
import 'employee_self_service_repository.dart';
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
          Align(
            alignment: Alignment.centerLeft,
            child: FilledButton.icon(
              onPressed: () => showDialog<void>(
                context: context,
                builder: (context) => const _LeaveRequestDialog(),
              ),
              icon: const Icon(Icons.add_rounded),
              label: const Text('Apply for leave'),
            ),
          ),
          const SizedBox(height: 20),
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
                      final isPending = row['status'] == 'Pending' ||
                          row['status'] == 'pending';
                      return Card(
                        child: ListTile(
                          title: Text(row['leaveType'] as String? ?? 'Leave'),
                          subtitle: Text(
                            '${DateFormat.yMMMd().format(from)} – ${DateFormat.yMMMd().format(to)} • ${row['days']} day(s)',
                          ),
                          trailing: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: <Widget>[
                              Text(row['status'] as String? ?? ''),
                              if (isPending)
                                TextButton(
                                  onPressed: () async {
                                    final branch = ref
                                        .read(selectedBranchProvider)
                                        .valueOrNull;
                                    if (branch == null) return;
                                    await ref
                                        .read(
                                            employeeSelfServiceRepositoryProvider)
                                        .cancelLeaveRequest(
                                          branchId: branch.id,
                                          requestId: row['id'] as String,
                                        );
                                    ref.invalidate(myLeaveRequestsProvider);
                                    ref.invalidate(myLeaveBalancesProvider);
                                  },
                                  child: const Text('Cancel'),
                                ),
                            ],
                          ),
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

class _LeaveRequestDialog extends ConsumerStatefulWidget {
  const _LeaveRequestDialog();

  @override
  ConsumerState<_LeaveRequestDialog> createState() =>
      _LeaveRequestDialogState();
}

class _LeaveRequestDialogState extends ConsumerState<_LeaveRequestDialog> {
  final TextEditingController _reasonController = TextEditingController();
  String? _leaveTypeId;
  DateTime? _fromDate;
  DateTime? _toDate;
  bool _submitting = false;

  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final leaveTypes = ref.watch(availableLeaveTypesProvider);
    final profile = ref.watch(myEmployeeProfileProvider);
    return AlertDialog(
      title: const Text('Apply for leave'),
      content: SizedBox(
        width: 420,
        child: leaveTypes.when(
          loading: () => const SizedBox(
            height: 100,
            child: Center(child: CircularProgressIndicator()),
          ),
          error: (error, stack) => const Text('Leave types could not be loaded.'),
          data: (types) {
            final activeTypes = types
                .where((type) => type['isActive'] == true)
                .toList(growable: false);
            return SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  DropdownButtonFormField<String>(
                    value: _leaveTypeId,
                    decoration: const InputDecoration(labelText: 'Leave type'),
                    items: activeTypes
                        .map(
                          (type) => DropdownMenuItem<String>(
                            value: type['id'] as String,
                            child: Text(type['name'] as String),
                          ),
                        )
                        .toList(growable: false),
                    onChanged: (value) => setState(() => _leaveTypeId = value),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: () => _chooseDate(true),
                    icon: const Icon(Icons.calendar_today_rounded),
                    label: Text(
                      _fromDate == null
                          ? 'Start date'
                          : DateFormat.yMMMd().format(_fromDate!),
                    ),
                  ),
                  OutlinedButton.icon(
                    onPressed: () => _chooseDate(false),
                    icon: const Icon(Icons.event_rounded),
                    label: Text(
                      _toDate == null
                          ? 'End date'
                          : DateFormat.yMMMd().format(_toDate!),
                    ),
                  ),
                  TextField(
                    controller: _reasonController,
                    maxLines: 3,
                    decoration: const InputDecoration(
                      labelText: 'Reason',
                      hintText: 'Add a short reason for your request',
                    ),
                  ),
                  if (profile.hasError)
                    const Padding(
                      padding: EdgeInsets.only(top: 8),
                      child: Text('Employee profile could not be loaded.'),
                    ),
                  if (leaveTypes.hasValue && activeTypes.isEmpty)
                    const Padding(
                      padding: EdgeInsets.only(top: 8),
                      child: Text('No active leave types are configured.'),
                    ),
                ],
              ),
            );
          },
        ),
      ),
      actions: <Widget>[
        TextButton(
          onPressed: _submitting ? null : () => Navigator.pop(context),
          child: const Text('Close'),
        ),
        FilledButton(
          onPressed: _submitting ? null : _submit,
          child: _submitting
              ? const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : const Text('Submit request'),
        ),
      ],
    );
  }

  Future<void> _chooseDate(bool isStart) async {
    final now = DateTime.now();
    final selected = isStart ? _fromDate : _toDate;
    final date = await showDatePicker(
      context: context,
      initialDate: selected ?? now,
      firstDate: DateTime(now.year, now.month, now.day),
      lastDate: DateTime(now.year + 2),
    );
    if (date == null) return;
    setState(() {
      if (isStart) {
        _fromDate = date;
        if (_toDate != null && _toDate!.isBefore(date)) _toDate = date;
      } else {
        _toDate = date;
      }
    });
  }

  Future<void> _submit() async {
    final branch = ref.read(selectedBranchProvider).valueOrNull;
    final profile = ref.read(myEmployeeProfileProvider).valueOrNull;
    final leaveTypeId = _leaveTypeId;
    final fromDate = _fromDate;
    final toDate = _toDate;
    final reason = _reasonController.text.trim();
    if (branch == null ||
        profile == null ||
        profile['id'] is! String ||
        leaveTypeId == null ||
        fromDate == null ||
        toDate == null ||
        toDate.isBefore(fromDate) ||
        reason.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Complete all leave request fields.')),
      );
      return;
    }

    setState(() => _submitting = true);
    try {
      await ref.read(employeeSelfServiceRepositoryProvider).createLeaveRequest(
            branchId: branch.id,
            employeeId: profile['id'] as String,
            leaveTypeId: leaveTypeId,
            fromDate: fromDate,
            toDate: toDate,
            days: (toDate.difference(fromDate).inDays + 1).toDouble(),
            reason: reason,
          );
      ref.invalidate(myLeaveRequestsProvider);
      ref.invalidate(myLeaveBalancesProvider);
      if (mounted) Navigator.pop(context);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Leave request was not submitted. Please retry.'),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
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
                    title: Text(
                      DateFormat.yMMMM().format(DateTime(year, month)),
                    ),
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
