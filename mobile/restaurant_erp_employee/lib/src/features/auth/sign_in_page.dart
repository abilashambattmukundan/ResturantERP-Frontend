import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/security/auth_configuration.dart';
import '../../core/security/auth_providers.dart';
import '../attendance/attendance_home_page.dart';
import '../attendance/attendance_kiosk_page.dart';

class AuthenticationGate extends ConsumerWidget {
  const AuthenticationGate({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authentication = ref.watch(authenticatedProvider);
    return authentication.when(
      loading: () => const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      ),
      error: (error, stack) => const _SignInPage(
        configurationError: false,
      ),
      data: (authenticated) => authenticated
          ? const AttendanceHomePage()
          : _SignInPage(
              configurationError: !AuthConfiguration.current.isConfigured,
            ),
    );
  }
}

class _SignInPage extends ConsumerWidget {
  const _SignInPage({required this.configurationError});

  final bool configurationError;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authentication = ref.watch(authenticatedProvider);
    final notifier = ref.read(authenticatedProvider.notifier);
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  Icon(
                    Icons.restaurant_rounded,
                    size: 56,
                    color: Theme.of(context).colorScheme.primary,
                  ),
                  const SizedBox(height: 20),
                  Text(
                    'RestaurantERP Employee',
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'Sign in with your organization account to access your branch, shifts and attendance.',
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 24),
                  if (configurationError)
                    const Text(
                      'Mobile sign-in is not configured for this build. Provide the organization OIDC issuer, public client ID and registered redirect URI through secure build configuration.',
                      textAlign: TextAlign.center,
                    )
                  else
                    FilledButton.icon(
                      onPressed: authentication.isLoading
                          ? null
                          : () => notifier.signIn(),
                      icon: const Icon(Icons.lock_open_rounded),
                      label: const Text('Sign in securely'),
                    ),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => const AttendanceKioskPage(),
                      ),
                    ),
                    icon: const Icon(Icons.point_of_sale_rounded),
                    label: const Text('Open attendance kiosk'),
                  ),
                  if (authentication.hasError) ...<Widget>[
                    const SizedBox(height: 12),
                    Text(
                      'Sign-in could not be completed. Check your organization account and try again.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: Theme.of(context).colorScheme.error,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
