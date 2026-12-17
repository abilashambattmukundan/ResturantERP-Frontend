import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../core/network/api_client.dart';
import '../../core/security/session_store.dart';
import 'attendance_security_repository.dart';

final attendanceSecurityRepositoryProvider = Provider<AttendanceSecurityRepository>(
  (ref) => AttendanceSecurityRepository(ref.watch(apiClientProvider)),
);

class AttendanceSecurityPage extends ConsumerStatefulWidget {
  const AttendanceSecurityPage({required this.branchId, super.key});
  final String branchId;

  @override
  ConsumerState<AttendanceSecurityPage> createState() => _AttendanceSecurityPageState();
}

class _AttendanceSecurityPageState extends ConsumerState<AttendanceSecurityPage> {
  final _deviceId = TextEditingController();
  final _deviceName = TextEditingController(text: 'Attendance Kiosk');
  final _newPin = TextEditingController();
  final _currentPin = TextEditingController();
  final _verifyPinController = TextEditingController();
  bool _busy = false;
  String? _challenge;
  DateTime? _expiresAt;
  Timer? _timer;
  String? _kioskId;
  String? _kioskSecret;
  String? _message;
  bool _messageError = false;

  @override
  void initState() {
    super.initState();
    _loadKiosk();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _deviceId.dispose();
    _deviceName.dispose();
    _newPin.dispose();
    _currentPin.dispose();
    _verifyPinController.dispose();
    super.dispose();
  }

  Future<void> _loadKiosk() async {
    final saved = await ref.read(sessionStoreProvider)
        .readAttendanceKioskCredential(branchId: widget.branchId);
    if (!mounted || saved == null) return;
    setState(() {
      _kioskId = saved['deviceId'];
      _kioskSecret = saved['credential'];
    });
  }

  void _messageToUser(String value, {bool error = false}) {
    if (!mounted) return;
    setState(() {
      _message = value;
      _messageError = error;
    });
  }

  Future<String?> _scan() => Navigator.of(context).push<String>(
    MaterialPageRoute<String>(builder: (_) => const _AttendanceQrScanner()));

  String? _parseDeviceId(String raw) {
    final uri = Uri.tryParse(raw);
    if (uri != null && uri.scheme == 'restaurant-erp-attendance' && uri.host == 'device') {
      if (uri.queryParameters['branchId'] != widget.branchId) return null;
      final id = uri.queryParameters['deviceId'];
      if (id != null && id.isNotEmpty) return id;
    }
    final value = raw.trim();
    if (RegExp(r'^[0-9a-fA-F-]{36}$').hasMatch(value)) return value;
    return null;
  }

  Future<void> _scanKiosk() async {
    final value = await _scan();
    if (value == null) return;
    final id = _parseDeviceId(value);
    if (id == null) {
      _messageToUser('Invalid kiosk QR or QR belongs to another branch.', error: true);
      return;
    }
    _deviceId.text = id;
    _messageToUser('Kiosk device scanned.');
  }

  Future<void> _generateChallenge() async {
    final id = _deviceId.text.trim();
    if (id.isEmpty) {
      _messageToUser('Scan the kiosk pairing QR or enter its device ID.', error: true);
      return;
    }
    setState(() => _busy = true);
    try {
      final data = await ref.read(attendanceSecurityRepositoryProvider)
          .createQrChallenge(branchId: widget.branchId, deviceId: id);
      final token = data['token'] as String?;
      final expiry = DateTime.tryParse(data['expiresAtUtc'] as String? ?? '');
      if (token == null || token.isEmpty || expiry == null) {
        throw StateError('The server returned an invalid challenge.');
      }
      _timer?.cancel();
      setState(() {
        _challenge = token;
        _expiresAt = expiry.toUtc();
      });
      _timer = Timer.periodic(const Duration(seconds: 1), (_) {
        if (_expiresAt != null && !DateTime.now().toUtc().isBefore(_expiresAt!)) {
          _timer?.cancel();
          if (mounted) setState(() => _challenge = null);
        } else if (mounted) {
          setState(() {});
        }
      });
      _messageToUser('Show this one-time QR to the registered kiosk.');
    } catch (error) {
      _messageToUser('Could not create QR challenge: ' + error.toString(), error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _enrollKiosk() async {
    final name = _deviceName.text.trim();
    if (name.isEmpty) {
      _messageToUser('Enter a kiosk name.', error: true);
      return;
    }
    setState(() => _busy = true);
    try {
      final data = await ref.read(attendanceSecurityRepositoryProvider)
          .enrollDevice(branchId: widget.branchId, name: name);
      final id = data['id'] as String?;
      final secret = data['credential'] as String?;
      if (id == null || secret == null || secret.isEmpty) {
        throw StateError('The server did not return a device credential.');
      }
      await ref.read(sessionStoreProvider).saveAttendanceKioskCredential(
        branchId: widget.branchId, deviceId: id, credential: secret);
      setState(() {
        _kioskId = id;
        _kioskSecret = secret;
      });
      _messageToUser('Kiosk enrolled. Its secret is stored in secure storage.');
    } catch (error) {
      _messageToUser('Kiosk enrollment failed: ' + error.toString(), error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _rotateKiosk() async {
    final id = _kioskId;
    if (id == null) return;
    setState(() => _busy = true);
    try {
      final data = await ref.read(attendanceSecurityRepositoryProvider)
          .rotateDevice(branchId: widget.branchId, deviceId: id);
      final secret = data['credential'] as String?;
      if (secret == null || secret.isEmpty) throw StateError('Missing rotated credential.');
      await ref.read(sessionStoreProvider).saveAttendanceKioskCredential(
        branchId: widget.branchId, deviceId: id, credential: secret);
      setState(() => _kioskSecret = secret);
      _messageToUser('Credential rotated; the previous secret is invalid.');
    } catch (error) {
      _messageToUser('Rotation failed: ' + error.toString(), error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _revokeKiosk() async {
    final id = _kioskId;
    if (id == null) return;
    setState(() => _busy = true);
    try {
      await ref.read(attendanceSecurityRepositoryProvider)
          .revokeDevice(branchId: widget.branchId, deviceId: id);
      await ref.read(sessionStoreProvider).clearAttendanceKioskCredential();
      setState(() {
        _kioskId = null;
        _kioskSecret = null;
      });
      _messageToUser('Kiosk device revoked.');
    } catch (error) {
      _messageToUser('Revocation failed: ' + error.toString(), error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _redeemEmployeeQr() async {
    final id = _kioskId;
    final secret = _kioskSecret;
    if (id == null || secret == null) {
      _messageToUser('Enroll this device as a kiosk first.', error: true);
      return;
    }
    final token = await _scan();
    if (token == null) return;
    setState(() => _busy = true);
    try {
      final data = await ref.read(attendanceSecurityRepositoryProvider).redeemQrChallenge(
        branchId: widget.branchId, deviceId: id, token: token, credential: secret);
      _messageToUser((data['employeeCode']?.toString() ?? 'Employee') + ' verified by kiosk.');
    } catch (error) {
      _messageToUser('QR validation failed: ' + error.toString(), error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _savePin() async {
    final pin = _newPin.text;
    if (!RegExp(r'^\d{6}$').hasMatch(pin)) {
      _messageToUser('PIN must contain exactly six digits.', error: true);
      return;
    }
    setState(() => _busy = true);
    try {
      await ref.read(attendanceSecurityRepositoryProvider).setPin(
        branchId: widget.branchId, pin: pin,
        currentPin: _currentPin.text.isEmpty ? null : _currentPin.text);
      _newPin.clear();
      _currentPin.clear();
      _messageToUser('Attendance PIN saved.');
    } catch (error) {
      _messageToUser('PIN update failed: ' + error.toString(), error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _verifyPin() async {
    final pin = _verifyPinController.text;
    if (!RegExp(r'^\d{6}$').hasMatch(pin)) {
      _messageToUser('Enter your six-digit PIN.', error: true);
      return;
    }
    setState(() => _busy = true);
    try {
      await ref.read(attendanceSecurityRepositoryProvider)
          .verifyPin(branchId: widget.branchId, pin: pin);
      _verifyPinController.clear();
      _messageToUser('Attendance PIN verified.');
    } catch (error) {
      _messageToUser('PIN verification failed. Repeated failures may lock verification for 15 minutes.', error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final remaining = _expiresAt == null
        ? 0
        : _expiresAt!.difference(DateTime.now().toUtc()).inSeconds.clamp(0, 60);
    final pairing = _kioskId == null ? null :
        'restaurant-erp-attendance://device?branchId=' + widget.branchId + '&deviceId=' + _kioskId!;

    return Scaffold(
      appBar: AppBar(title: const Text('Attendance security')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: <Widget>[
            if (_message != null)
              Card(
                color: _messageError ? Theme.of(context).colorScheme.errorContainer
                    : Theme.of(context).colorScheme.secondaryContainer,
                child: Padding(padding: const EdgeInsets.all(12), child: Text(_message!)),
              ),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: <Widget>[
                  Text('Employee attendance QR', style: Theme.of(context).textTheme.titleLarge),
                  const SizedBox(height: 8),
                  const Text('Scan a registered kiosk pairing QR, then show your short-lived QR challenge to the kiosk.'),
                  const SizedBox(height: 12),
                  TextField(controller: _deviceId, decoration: const InputDecoration(
                    labelText: 'Kiosk device ID', border: OutlineInputBorder())),
                  OutlinedButton.icon(
                    onPressed: _busy ? null : _scanKiosk,
                    icon: const Icon(Icons.qr_code_scanner_rounded),
                    label: const Text('Scan kiosk pairing QR')),
                  FilledButton.icon(
                    onPressed: _busy ? null : _generateChallenge,
                    icon: const Icon(Icons.qr_code_2_rounded),
                    label: const Text('Generate attendance QR')),
                  if (_challenge != null && remaining > 0) ...<Widget>[
                    const SizedBox(height: 12),
                    Center(child: QrImageView(data: _challenge!, size: 220, backgroundColor: Colors.white)),
                    Center(child: Text('Expires in ' + remaining.toString() + ' seconds')),
                  ],
                ]),
              ),
            ),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: <Widget>[
                  Text('Kiosk device setup', style: Theme.of(context).textTheme.titleLarge),
                  const SizedBox(height: 8),
                  const Text('Branch managers can enroll this device. The kiosk secret is kept in secure storage and is never shown again.'),
                  const SizedBox(height: 12),
                  TextField(controller: _deviceName, decoration: const InputDecoration(
                    labelText: 'Kiosk name', border: OutlineInputBorder())),
                  if (_kioskId == null)
                    FilledButton.icon(onPressed: _busy ? null : _enrollKiosk,
                      icon: const Icon(Icons.add_moderator_rounded), label: const Text('Enroll this device'))
                  else ...<Widget>[
                    Text('Registered device: ' + _kioskId!),
                    if (pairing != null)
                      Center(child: QrImageView(data: pairing, size: 180, backgroundColor: Colors.white)),
                    const Text('Employees scan this branch-bound pairing QR to create their one-time challenge.'),
                    OutlinedButton.icon(onPressed: _busy ? null : _rotateKiosk,
                      icon: const Icon(Icons.autorenew_rounded), label: const Text('Rotate kiosk credential')),
                    OutlinedButton.icon(onPressed: _busy ? null : _revokeKiosk,
                      icon: const Icon(Icons.block_rounded), label: const Text('Revoke kiosk device')),
                    FilledButton.icon(onPressed: _busy ? null : _redeemEmployeeQr,
                      icon: const Icon(Icons.qr_code_scanner_rounded), label: const Text('Scan and verify employee QR')),
                  ],
                ]),
              ),
            ),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: <Widget>[
                  Text('Attendance PIN', style: Theme.of(context).textTheme.titleLarge),
                  const SizedBox(height: 8),
                  const Text('Set or change your six-digit PIN. A current PIN is required when changing an existing PIN.'),
                  const SizedBox(height: 12),
                  TextField(controller: _newPin, obscureText: true, keyboardType: TextInputType.number,
                    maxLength: 6, decoration: const InputDecoration(labelText: 'New PIN', border: OutlineInputBorder())),
                  TextField(controller: _currentPin, obscureText: true, keyboardType: TextInputType.number,
                    maxLength: 6, decoration: const InputDecoration(labelText: 'Current PIN (if already enrolled)', border: OutlineInputBorder())),
                  FilledButton(onPressed: _busy ? null : _savePin, child: const Text('Save or change PIN')),
                  const Divider(height: 24),
                  TextField(controller: _verifyPinController, obscureText: true, keyboardType: TextInputType.number,
                    maxLength: 6, decoration: const InputDecoration(labelText: 'Verify PIN', border: OutlineInputBorder())),
                  FilledButton.tonal(onPressed: _busy ? null : _verifyPin, child: const Text('Verify PIN')),
                ]),
              ),
            ),
            if (_busy) const LinearProgressIndicator(),
          ],
        ),
      ),
    );
  }
}

class _AttendanceQrScanner extends StatefulWidget {
  const _AttendanceQrScanner();
  @override
  State<_AttendanceQrScanner> createState() => _AttendanceQrScannerState();
}

class _AttendanceQrScannerState extends State<_AttendanceQrScanner> {
  bool _handled = false;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Scan attendance QR')),
    body: MobileScanner(onDetect: (capture) {
      if (_handled || capture.barcodes.isEmpty) return;
      final value = capture.barcodes.first.rawValue;
      if (value == null || value.isEmpty) return;
      _handled = true;
      Navigator.of(context).pop(value);
    }),
  );
}
