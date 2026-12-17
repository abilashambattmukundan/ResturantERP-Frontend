import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/security/auth_providers.dart';
import '../branch/branch.dart';
import '../branch/branch_providers.dart';
import '../self_service/self_service_page.dart';
import 'attendance_providers.dart';
import 'attendance_correction_page.dart';
import 'attendance_correction_requests_page.dart';
import 'attendance_record.dart';
import 'attendance_security_page.dart';

class AttendanceHomePage extends ConsumerWidget {
  const AttendanceHomePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.watch(attendanceSyncServiceProvider);
    final branches = ref.watch(availableBranchesProvider);
    final selectedBranch = ref.watch(selectedBranchProvider);
    final attendance = ref.watch(myAttendanceProvider);
    final actions = ref.watch(attendanceActionsProvider);
    final outbox = ref.watch(attendanceOutboxProvider);
    final cachedOpen = ref.watch(attendanceCachedOpenProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('My attendance'),
        actions: <Widget>[
          IconButton(
            tooltip: 'Refresh',
            onPressed: () => ref.invalidate(myAttendanceProvider),
            icon: const Icon(Icons.refresh_rounded),
          ),
          IconButton(
            tooltip: 'Attendance security',
            onPressed: selectedBranch.valueOrNull == null
                ? null
                : () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => AttendanceSecurityPage(
                          branchId: selectedBranch.valueOrNull!.id,
                        ),
                      ),
                    ),
            icon: const Icon(Icons.qr_code_2_rounded),
          ),

          IconButton(
            tooltip: 'Sign out',
            onPressed: () =>
                ref.read(authenticatedProvider.notifier).signOut(),
            icon: const Icon(Icons.logout_rounded),
          ),
        ],
      ),
      body: SafeArea(
        child: branches.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (error, stack) => _ErrorState(
            message: 'Unable to load your branches.',
            onRetry: () => ref.invalidate(availableBranchesProvider),
          ),
          data: (items) {
            if (items.isEmpty) {
              return const _MessageState(
                icon: Icons.store_outlined,
                title: 'No branch access',
                message: 'Your HRMS account has no active branch assigned.',
              );
            }
            return selectedBranch.when(
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (error, stack) => _ErrorState(
                message: 'Unable to restore your selected branch.',
                onRetry: () => ref.invalidate(selectedBranchProvider),
              ),
              data: (branch) {
                if (branch == null) {
                  return _BranchPicker(
                    branches: items,
                    onSelected: (value) => ref
                        .read(selectedBranchProvider.notifier)
                        .select(value),
                  );
                }
                final todayRecord = attendance.valueOrNull
                    ?.where((record) =>
                        DateUtils.isSameDay(record.workDate, DateTime.now()))
                    .firstOrNull;
                final pendingEvents = outbox.valueOrNull
                        ?.where((event) => event.state == 'pending' && event.branchId == branch.id)
                        .toList(growable: false) ??
                    const [];
                final latestPendingEvent = pendingEvents.firstOrNull;
                final serverKnownOpen = todayRecord != null
                    ? todayRecord.punchInUtc != null && todayRecord.punchOutUtc == null
                    : cachedOpen.valueOrNull ?? false;
                final isPunchedIn = latestPendingEvent?.action == 'punch-in'
                    ? true
                    : latestPendingEvent?.action == 'punch-out'
                        ? false
                        : serverKnownOpen;
                // Allow an offline command after initial loading; its local state remains
                // explicitly pending until the server acknowledges it.
                final canPunch = !attendance.isLoading;
                return ListView(
                  padding: const EdgeInsets.all(20),
                  children: <Widget>[
                    Row(
                      children: <Widget>[
                        Expanded(
                          child: Text(
                            'Good day',
                            style: Theme.of(context).textTheme.headlineMedium,
                          ),
                        ),
                        TextButton.icon(
                          onPressed: () => ref
                              .read(selectedBranchProvider.notifier)
                              .clear(),
                          icon: const Icon(Icons.swap_horiz_rounded),
                          label: const Text('Branch'),
                        ),
                      ],
                    ),
                    Text(
                      branch.name,
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                    const SizedBox(height: 20),
                    _TodayCard(record: todayRecord),
                    const SizedBox(height: 14),
                    Row(
                      children: <Widget>[
                        Expanded(
                          child: FilledButton.icon(
                            onPressed: !canPunch || actions.isLoading || isPunchedIn
                                ? null
                                : () => _runAction(
                                      context,
                                      ref.read(
                                        attendanceActionsProvider.notifier,
                                      ),
                                      true,
                                    ),
                            icon: const Icon(Icons.login_rounded),
                            label: const Text('Clock in'),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: !canPunch || actions.isLoading || !isPunchedIn
                                ? null
                                : () => _runAction(
                                      context,
                                      ref.read(
                                        attendanceActionsProvider.notifier,
                                      ),
                                      false,
                                    ),
                            icon: const Icon(Icons.logout_rounded),
                            label: const Text('Clock out'),
                          ),
                        ),
                      ],
                    ),
                    if (actions.hasError) ...<Widget>[
                      const SizedBox(height: 10),
                      Text(
                        'Attendance action failed. Please refresh and try again.',
                        style: TextStyle(
                          color: Theme.of(context).colorScheme.error,
                        ),
                      ),
                    ],
                    outbox.when(
                      loading: () => const SizedBox.shrink(),
                      error: (error, stack) => const SizedBox.shrink(),
                      data: (events) {
                        if (events.isEmpty) return const SizedBox.shrink();
                        return Card(
                          child: Padding(
                            padding: const EdgeInsets.all(12),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: <Widget>[
                                Text(
                                  'Offline attendance events',
                                  style: Theme.of(context).textTheme.titleMedium,
                                ),
                                for (final event in events)
                                  ListTile(
                                    dense: true,
                                    contentPadding: EdgeInsets.zero,
                                    title: Text(event.action == 'punch-in'
                                        ? 'Clock-in'
                                        : 'Clock-out'),
                                    subtitle: Text(
                                      event.state == 'pending'
                                          ? 'Pending sync'
                                          : '${event.state}: ${event.message ?? 'Please review'}',
                                    ),
                                    trailing: event.state == 'pending'
                                        ? const Icon(Icons.cloud_upload_outlined)
                                        : event.branchId.isEmpty
                                            ? const Icon(Icons.warning_amber_rounded)
                                            : IconButton(
                                            tooltip: 'Retry event',
                                            icon: const Icon(Icons.refresh_rounded),
                                            onPressed: () async {
                                              await ref
                                                  .read(attendanceOutboxStoreProvider)
                                                  .retry(event.eventId);
                                              await ref
                                                  .read(attendanceSyncServiceProvider)
                                                  .syncPending(branchId: event.branchId);
                                            },
                                          ),
                                  ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: 24),
                    Text(
                      'Recent attendance',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: 10),
                    attendance.when(
                      loading: () => const LinearProgressIndicator(),
                      error: (error, stack) => _ErrorState(
                        message: 'Unable to load attendance history.',
                        onRetry: () => ref.invalidate(myAttendanceProvider),
                      ),
                      data: (records) => records.isEmpty
                          ? const _MessageState(
                              icon: Icons.event_busy_outlined,
                              title: 'No attendance records',
                              message:
                                  'Your confirmed attendance history will appear here.',
                            )
                          : Column(
                              children: records
                                  .map((record) => _AttendanceRow(
                                        date: record.workDate,
                                        status: record.status,
                                        punchIn: record.punchInUtc,
                                        punchOut: record.punchOutUtc,
                                        onRequestCorrection: () => Navigator.of(context).push(
                                          MaterialPageRoute<void>(
                                            builder: (context) => AttendanceCorrectionPage(record: record),
                                          ),
                                        ),
                                      ))
                                  .toList(growable: false),
                            ),
                    ),
                    const SizedBox(height: 24),
                    _ServiceTile(
                      icon: Icons.fact_check_outlined,
                      title: 'Correction requests',
                      subtitle: 'Review the status of your requests',
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (context) => const AttendanceCorrectionRequestsPage(),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    _ServiceTile(
                      icon: Icons.calendar_month_rounded,
                      title: 'My shifts',
                      subtitle: 'View your upcoming roster',
                      onTap: () => _openServices(context, 0),
                    ),
                    const SizedBox(height: 10),
                    _ServiceTile(
                      icon: Icons.event_available_rounded,
                      title: 'Leave requests',
                      subtitle: 'Apply for leave and check decisions',
                      onTap: () => _openServices(context, 1),
                    ),
                    const SizedBox(height: 10),
                    _ServiceTile(
                      icon: Icons.receipt_long_rounded,
                      title: 'Payslips',
                      subtitle: 'Access approved monthly payslips',
                      onTap: () => _openServices(context, 2),
                    ),
                  ],
                );
              },
            );
          },
        ),
      ),
    );
  }

  void _openServices(BuildContext context, int tab) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (context) => EmployeeSelfServicePage(initialTab: tab),
      ),
    );
  }

  Future<void> _runAction(
    BuildContext context,
    AttendanceActionsNotifier notifier,
    bool punchIn,
  ) async {
    try {
      if (punchIn) {
        await notifier.punchIn();
      } else {
        await notifier.punchOut();
      }
    } catch (_) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Attendance could not be recorded. Please retry.'),
          ),
        );
      }
    }
  }
}

class _BranchPicker extends StatelessWidget {
  const _BranchPicker({required this.branches, required this.onSelected});

  final List<EmployeeBranch> branches;
  final ValueChanged<EmployeeBranch> onSelected;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: <Widget>[
        Text(
          'Choose your branch',
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: 8),
        const Text('Select the branch where you are scheduled to work.'),
        const SizedBox(height: 16),
        for (final branch in branches)
          Card(
            child: ListTile(
              title: Text(branch.name),
              subtitle: Text(branch.code),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: () => onSelected(branch),
            ),
          ),
      ],
    );
  }
}

class _TodayCard extends StatelessWidget {
  const _TodayCard({required this.record});

  final AttendanceRecord? record;

  @override
  Widget build(BuildContext context) {
    final punchIn = record?.punchInUtc;
    final punchOut = record?.punchOutUtc;
    final status = record?.status ?? 'Not started';
    return Card(
      color: Theme.of(context).colorScheme.primaryContainer,
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Text('TODAY', style: Theme.of(context).textTheme.labelLarge),
            const SizedBox(height: 14),
            Text(
              punchIn == null
                  ? '--:--'
                  : DateFormat.jm().format(punchIn.toLocal()),
              style: Theme.of(context).textTheme.displaySmall,
            ),
            Text('Status: $status'),
            const SizedBox(height: 8),
            Text(
              punchOut == null
                  ? 'Punch-out: not recorded'
                  : 'Punch-out: ${DateFormat.jm().format(punchOut.toLocal())}',
            ),
          ],
        ),
      ),
    );
  }
}

class _AttendanceRow extends StatelessWidget {
  const _AttendanceRow({
    required this.date,
    required this.status,
    required this.punchIn,
    required this.punchOut,
    required this.onRequestCorrection,
  });

  final DateTime date;
  final String status;
  final DateTime? punchIn;
  final DateTime? punchOut;
  final VoidCallback onRequestCorrection;

  @override
  Widget build(BuildContext context) {
    final punchInText = punchIn == null ? '—' : DateFormat.jm().format(punchIn!.toLocal());
    final punchOutText = punchOut == null ? '—' : DateFormat.jm().format(punchOut!.toLocal());
    return Card(
      child: ListTile(
        title: Text(DateFormat.yMMMd().format(date)),
        subtitle: Text('$punchInText  •  $punchOutText'),
        trailing: TextButton(
          onPressed: onRequestCorrection,
          child: const Text('Request correction'),
        ),
      ),
    );
  }
}

class _ServiceTile extends StatelessWidget {
  const _ServiceTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: ListTile(
        leading: CircleAvatar(child: Icon(icon)),
        title: Text(title),
        subtitle: Text(subtitle),
        trailing: const Icon(Icons.chevron_right_rounded),
        onTap: onTap,
      ),
    );
  }
}

class _ErrorState extends StatelessWidget {
  const _ErrorState({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return _MessageState(
      icon: Icons.cloud_off_outlined,
      title: 'Something went wrong',
      message: message,
      action: TextButton(
        onPressed: onRetry,
        child: const Text('Try again'),
      ),
    );
  }
}

class _MessageState extends StatelessWidget {
  const _MessageState({
    required this.icon,
    required this.title,
    required this.message,
    this.action,
  });

  final IconData icon;
  final String title;
  final String message;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Icon(icon, size: 40),
            const SizedBox(height: 12),
            Text(title, style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 6),
            Text(message, textAlign: TextAlign.center),
            if (action != null) action!,
          ],
        ),
      ),
    );
  }
}
