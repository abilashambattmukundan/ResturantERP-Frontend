import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../../core/network/api_client.dart';
import '../../core/security/session_store.dart';
import 'attendance_security_repository.dart';

class AttendanceKioskPage extends ConsumerStatefulWidget {
  const AttendanceKioskPage({super.key});

  @override
  ConsumerState<AttendanceKioskPage> createState() => _AttendanceKioskPageState();
}

class _AttendanceKioskPageState extends ConsumerState<AttendanceKioskPage> {
  Map<String, String>? _credentials;
  bool _loading = true;
  bool _busy = false;
  String? _message;
  bool _error = false;

  @override
  void initState() {
    super.initState();
    _loadCredentials();
  }

  Future<void> _loadCredentials() async {
    final value = await ref.read(sessionStoreProvider)
        .readAnyAttendanceKioskCredential();
    if (!mounted) return;
    setState(() {
      _credentials = value;
      _loading = false;
    });
  }

  Future<String?> _scanEmployeeQr() => Navigator.of(context).push<String>(
    MaterialPageRoute<String>(builder: (_) => const _KioskQrScanner()));

  Future<void> _scanAndVerify() async {
    final credentials = _credentials;
    if (credentials == null) {
      setState(() {
        _message = 'This device is not enrolled as an attendance kiosk. Sign in as a branch manager and enroll it first.';
        _error = true;
      });
      return;
    }
    final token = await _scanEmployeeQr();
    if (token == null || token.isEmpty) return;
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      final repository = AttendanceSecurityRepository(ref.read(apiClientProvider));
      final result = await repository.redeemQrChallenge(
        branchId: credentials['branchId']!,
        deviceId: credentials['deviceId']!,
        token: token,
        credential: credentials['credential']!,
      );
      final employeeCode = result['employeeCode']?.toString() ?? 'Employee';
      setState(() {
        _message = employeeCode + ' successfully verified.';
        _error = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _message = 'Verification failed. The QR may be expired, already used, or this kiosk may have been revoked.';
        _error = true;
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Attendance kiosk')),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  Icon(Icons.point_of_sale_rounded,
                    size: 56, color: Theme.of(context).colorScheme.primary),
                  const SizedBox(height: 16),
                  Text('RestaurantERP attendance kiosk',
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.titleLarge),
                  const SizedBox(height: 8),
                  if (_loading)
                    const Center(child: CircularProgressIndicator())
                  else if (_credentials == null)
                    const Text(
                      'No kiosk credential is stored on this device. Sign in with a branch manager account, open Attendance Security and enroll this device.',
                      textAlign: TextAlign.center,
                    )
                  else ...<Widget>[
                    Text('Registered branch: ' + _credentials!['branchId']!,
                      textAlign: TextAlign.center),
                    const SizedBox(height: 8),
                    const Text(
                      'Scan an employee one-time QR code. The kiosk credential is read from secure storage and is never displayed.',
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 20),
                    FilledButton.icon(
                      onPressed: _busy ? null : _scanAndVerify,
                      icon: const Icon(Icons.qr_code_scanner_rounded),
                      label: const Text('Scan employee attendance QR'),
                    ),
                  ],
                  if (_message != null) ...<Widget>[
                    const SizedBox(height: 16),
                    Card(
                      color: _error
                          ? Theme.of(context).colorScheme.errorContainer
                          : Theme.of(context).colorScheme.secondaryContainer,
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Text(_message!, textAlign: TextAlign.center),
                      ),
                    ),
                  ],
                  if (_busy) const LinearProgressIndicator(),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _KioskQrScanner extends StatefulWidget {
  const _KioskQrScanner();

  @override
  State<_KioskQrScanner> createState() => _KioskQrScannerState();
}

class _KioskQrScannerState extends State<_KioskQrScanner> {
  bool _handled = false;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Scan employee QR')),
    body: MobileScanner(onDetect: (capture) {
      if (_handled || capture.barcodes.isEmpty) return;
      final value = capture.barcodes.first.rawValue;
      if (value == null || value.isEmpty) return;
      _handled = true;
      Navigator.of(context).pop(value);
    }),
  );
}
