import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import 'attendance_providers.dart';
import 'attendance_record.dart';

class AttendanceCorrectionPage extends ConsumerStatefulWidget {
  const AttendanceCorrectionPage({required this.record, super.key});

  final AttendanceRecord record;

  @override
  ConsumerState<AttendanceCorrectionPage> createState() =>
      _AttendanceCorrectionPageState();
}

class _AttendanceCorrectionPageState
    extends ConsumerState<AttendanceCorrectionPage> {
  final _formKey = GlobalKey<FormState>();
  final _reasonController = TextEditingController();
  late String _status;
  DateTime? _punchIn;
  DateTime? _punchOut;

  @override
  void initState() {
    super.initState();
    _status = widget.record.status;
    _punchIn = widget.record.punchInUtc;
    _punchOut = widget.record.punchOutUtc;
  }

  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }

  Future<DateTime?> _pickDateTime(DateTime? current) async {
    final initial = (current ?? DateTime.now()).toLocal();
    final date = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime.now().subtract(const Duration(days: 365)),
      lastDate: DateTime.now(),
    );
    if (date == null || !mounted) return current;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(initial),
    );
    if (time == null) return current;
    return DateTime(date.year, date.month, date.day, time.hour, time.minute)
        .toUtc();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    if (_punchOut != null && _punchIn == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('A punch-out requires a punch-in.')),
      );
      return;
    }
    if (_punchIn != null && _punchOut != null &&
        !_punchOut!.isAfter(_punchIn!)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Punch-out must be after punch-in.')),
      );
      return;
    }
    try {
      await ref.read(attendanceActionsProvider.notifier).submitCorrection(
            attendanceId: widget.record.id,
            status: _status,
            punchInUtc: _punchIn,
            punchOutUtc: _punchOut,
            reason: _reasonController.text.trim(),
          );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Correction request sent for review.')),
      );
      Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Could not submit the request. Please try again.'),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final actions = ref.watch(attendanceActionsProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Request attendance correction')),
      body: SafeArea(
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: <Widget>[
              Text(
                DateFormat.yMMMMd().format(widget.record.workDate),
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 8),
              const Text(
                'Your request will be reviewed by an HR or branch manager. '
                'Your attendance will not change until it is approved.',
              ),
              const SizedBox(height: 20),
              DropdownButtonFormField<String>(
                initialValue: _status,
                decoration: const InputDecoration(
                  labelText: 'Requested attendance status',
                  border: OutlineInputBorder(),
                ),
                items: const <DropdownMenuItem<String>>[
                  DropdownMenuItem(value: 'Present', child: Text('Present')),
                  DropdownMenuItem(value: 'Late', child: Text('Late')),
                  DropdownMenuItem(value: 'Absent', child: Text('Absent')),
                  DropdownMenuItem(value: 'HalfDay', child: Text('Half day')),
                  DropdownMenuItem(value: 'Leave', child: Text('Leave')),
                ],
                onChanged: (value) {
                  if (value != null) setState(() => _status = value);
                },
              ),
              const SizedBox(height: 16),
              _TimestampField(
                label: 'Punch in',
                value: _punchIn,
                onPick: () async {
                  final value = await _pickDateTime(_punchIn);
                  if (mounted) setState(() => _punchIn = value);
                },
                onClear: () => setState(() => _punchIn = null),
              ),
              const SizedBox(height: 12),
              _TimestampField(
                label: 'Punch out',
                value: _punchOut,
                onPick: () async {
                  final value = await _pickDateTime(_punchOut);
                  if (mounted) setState(() => _punchOut = value);
                },
                onClear: () => setState(() => _punchOut = null),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _reasonController,
                minLines: 3,
                maxLines: 5,
                maxLength: 500,
                decoration: const InputDecoration(
                  labelText: 'Reason for correction',
                  hintText: 'Explain what needs to be corrected.',
                  border: OutlineInputBorder(),
                  alignLabelWithHint: true,
                ),
                validator: (value) => value == null || value.trim().isEmpty
                    ? 'A reason is required.'
                    : null,
              ),
              const SizedBox(height: 20),
              FilledButton(
                onPressed: actions.isLoading ? null : _submit,
                child: actions.isLoading
                    ? const SizedBox(
                        height: 18,
                        width: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Submit for approval'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _TimestampField extends StatelessWidget {
  const _TimestampField({
    required this.label,
    required this.value,
    required this.onPick,
    required this.onClear,
  });

  final String label;
  final DateTime? value;
  final VoidCallback onPick;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: ListTile(
        title: Text(label),
        subtitle: Text(
          value == null
              ? 'Not recorded'
              : DateFormat.yMMMd().add_jm().format(value!.toLocal()),
        ),
        trailing: Wrap(
          spacing: 4,
          children: <Widget>[
            IconButton(
              tooltip: 'Choose date and time',
              onPressed: onPick,
              icon: const Icon(Icons.edit_calendar_outlined),
            ),
            IconButton(
              tooltip: 'Clear timestamp',
              onPressed: value == null ? null : onClear,
              icon: const Icon(Icons.clear_rounded),
            ),
          ],
        ),
      ),
    );
  }
}
