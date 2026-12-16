import 'package:flutter_appauth/flutter_appauth.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'auth_configuration.dart';
import 'auth_service.dart';
import 'session_store.dart';

final authServiceProvider = Provider<AuthService>((ref) {
  return AuthService(
    appAuth: const FlutterAppAuth(),
    sessionStore: ref.watch(sessionStoreProvider),
    configuration: AuthConfiguration.current,
  );
});

final authenticatedProvider =
    AsyncNotifierProvider<AuthenticationNotifier, bool>(
  AuthenticationNotifier.new,
);

class AuthenticationNotifier extends AsyncNotifier<bool> {
  @override
  Future<bool> build() async {
    final store = ref.read(sessionStoreProvider);
    final token = await store.readAccessToken();
    if (token == null || token.isEmpty) return false;
    if (await store.readIdentityScope() == null) {
      await store.saveIdentityScopeFromToken(token);
    }
    return true;
  }

  Future<void> signIn() async {
    state = const AsyncLoading();
    state = await AsyncValue.guard(() async {
      await ref.read(authServiceProvider).signIn();
      return true;
    });
  }

  Future<void> signOut() async {
    try {
      await ref.read(authServiceProvider).signOut();
    } finally {
      state = const AsyncData(false);
    }
  }
}
