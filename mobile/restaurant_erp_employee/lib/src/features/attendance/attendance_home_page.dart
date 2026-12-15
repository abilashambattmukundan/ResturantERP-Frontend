import 'package:flutter/material.dart';

class AttendanceHomePage extends StatelessWidget {
  const AttendanceHomePage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('My attendance'),
        actions: <Widget>[
          IconButton(
            tooltip: 'Notifications',
            onPressed: () {},
            icon: const Icon(Icons.notifications_none_rounded),
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: <Widget>[
            const _WelcomeHeader(),
            const SizedBox(height: 20),
            const _TodayAttendanceCard(),
            const SizedBox(height: 16),
            const _QuickActions(),
            const SizedBox(height: 20),
            Text('This week', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 12),
            const _EmptyWeekCard(),
            const SizedBox(height: 20),
            Text('Employee services',
                style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 12),
            const _ServiceTile(
              icon: Icons.calendar_month_rounded,
              title: 'My shifts',
              subtitle: 'View your upcoming roster',
            ),
            const SizedBox(height: 10),
            const _ServiceTile(
              icon: Icons.event_available_rounded,
              title: 'Leave requests',
              subtitle: 'Apply for leave and check decisions',
            ),
            const SizedBox(height: 10),
            const _ServiceTile(
              icon: Icons.receipt_long_rounded,
              title: 'Payslips',
              subtitle: 'Access approved monthly payslips',
            ),
            const SizedBox(height: 20),
            const _SetupNotice(),
          ],
        ),
      ),
    );
  }
}

class _WelcomeHeader extends StatelessWidget {
  const _WelcomeHeader();

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Text('Good day', style: Theme.of(context).textTheme.headlineMedium),
        const SizedBox(height: 4),
        Text(
          'Your workday, shifts and attendance in one place.',
          style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
        ),
      ],
    );
  }
}

class _TodayAttendanceCard extends StatelessWidget {
  const _TodayAttendanceCard();

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Card(
      color: colors.primaryContainer,
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Row(
              children: <Widget>[
                Icon(Icons.access_time_rounded, color: colors.onPrimaryContainer),
                const SizedBox(width: 8),
                Text(
                  'TODAY',
                  style: Theme.of(context).textTheme.labelLarge?.copyWith(
                        color: colors.onPrimaryContainer,
                        letterSpacing: 1.2,
                      ),
                ),
                const Spacer(),
                const _StatusPill(label: 'Not started'),
              ],
            ),
            const SizedBox(height: 18),
            Text(
              '--:--',
              style: Theme.of(context).textTheme.displaySmall?.copyWith(
                    color: colors.onPrimaryContainer,
                    fontWeight: FontWeight.w700,
                  ),
            ),
            Text(
              'No confirmed punch-in yet',
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: colors.onPrimaryContainer,
                  ),
            ),
            const SizedBox(height: 20),
            const Row(
              children: <Widget>[
                Expanded(
                  child: _TimeMetric(label: 'Scheduled shift', value: 'Not loaded'),
                ),
                Expanded(
                  child: _TimeMetric(label: 'Break', value: 'Not started'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _TimeMetric extends StatelessWidget {
  const _TimeMetric({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Text(label, style: Theme.of(context).textTheme.labelMedium),
        const SizedBox(height: 4),
        Text(value, style: Theme.of(context).textTheme.titleMedium),
      ],
    );
  }
}

class _StatusPill extends StatelessWidget {
  const _StatusPill({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.75),
        borderRadius: BorderRadius.circular(30),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        child: Text(label, style: Theme.of(context).textTheme.labelMedium),
      ),
    );
  }
}

class _QuickActions extends StatelessWidget {
  const _QuickActions();

  @override
  Widget build(BuildContext context) {
    return Row(
      children: <Widget>[
        Expanded(
          child: FilledButton.icon(
            onPressed: null,
            icon: const Icon(Icons.login_rounded),
            label: const Text('Clock in'),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: OutlinedButton.icon(
            onPressed: null,
            icon: const Icon(Icons.logout_rounded),
            label: const Text('Clock out'),
          ),
        ),
      ],
    );
  }
}

class _EmptyWeekCard extends StatelessWidget {
  const _EmptyWeekCard();

  @override
  Widget build(BuildContext context) {
    return const Card(
      child: Padding(
        padding: EdgeInsets.all(18),
        child: Row(
          children: <Widget>[
            Icon(Icons.calendar_today_outlined),
            SizedBox(width: 12),
            Expanded(
              child: Text('Your attendance summary will appear here.'),
            ),
          ],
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
  });

  final IconData icon;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: ListTile(
        leading: CircleAvatar(child: Icon(icon)),
        title: Text(title),
        subtitle: Text(subtitle),
        trailing: const Icon(Icons.chevron_right_rounded),
        onTap: null,
      ),
    );
  }
}

class _SetupNotice extends StatelessWidget {
  const _SetupNotice();

  @override
  Widget build(BuildContext context) {
    return const Card(
      child: Padding(
        padding: EdgeInsets.all(16),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Icon(Icons.info_outline_rounded),
            SizedBox(width: 12),
            Expanded(
              child: Text(
                'Attendance actions will be enabled after secure sign-in, branch selection and API synchronization are connected. No attendance has been recorded on this screen.',
              ),
            ),
          ],
        ),
      ),
    );
  }
}
