import 'package:dio/dio.dart';
import 'package:flutter_appauth/flutter_appauth.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../security/auth_configuration.dart';
import '../security/auth_providers.dart';
import '../security/session_store.dart';

final apiClientProvider = Provider<Dio>((ref) {
  final sessionStore = ref.watch(sessionStoreProvider);
  const baseUrl = String.fromEnvironment(
    'RESTAURANT_ERP_API_BASE_URL',
    defaultValue: 'https://localhost:7001',
  );
  final configuration = AuthConfiguration.current;
  final appAuth = const FlutterAppAuth();
  Future<String?>? refreshInFlight;

  final dio = Dio(
    BaseOptions(
      baseUrl: baseUrl,
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 20),
      sendTimeout: const Duration(seconds: 15),
      headers: const <String, Object>{
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
    ),
  );

  Future<String?> renewSession() async {
    final refreshToken = await sessionStore.readRefreshToken();
    if (refreshToken == null || refreshToken.isEmpty ||
        !configuration.isConfigured) {
      return null;
    }
    final result = await appAuth.token(
      TokenRequest(
        configuration.clientId,
        configuration.redirectUrl,
        issuer: configuration.issuer,
        refreshToken: refreshToken,
        scopes: configuration.scopes,
      ),
    );
    final accessToken = result.accessToken;
    if (accessToken == null || accessToken.isEmpty) return null;
    await sessionStore.saveIdentityScopeFromToken(accessToken);
    await sessionStore.saveAccessToken(accessToken);
    final idToken = result.idToken;
    if (idToken != null && idToken.isNotEmpty) {
      await sessionStore.saveIdToken(idToken);
    }
    final rotatedRefreshToken = result.refreshToken;
    if (rotatedRefreshToken != null && rotatedRefreshToken.isNotEmpty) {
      await sessionStore.saveRefreshToken(rotatedRefreshToken);
    }
    return accessToken;
  }

  dio.interceptors.add(
    InterceptorsWrapper(
      onRequest: (options, handler) async {
        final token = await sessionStore.readAccessToken();
        if (token != null && token.isNotEmpty) {
          options.headers['Authorization'] = 'Bearer $token';
        }
        handler.next(options);
      },
      onError: (error, handler) async {
        final request = error.requestOptions;
        if (error.response?.statusCode != 401 ||
            request.extra['authRetry'] == true) {
          handler.next(error);
          return;
        }

        try {
          // Share one refresh operation across concurrent 401 responses.
          final token = await (refreshInFlight ??= renewSession());
          refreshInFlight = null;
          if (token == null || token.isEmpty) {
            await sessionStore.clearSession();
            ref.invalidate(authenticatedProvider);
            handler.next(error);
            return;
          }
          request.extra['authRetry'] = true;
          request.headers['Authorization'] = 'Bearer $token';
          handler.resolve(await dio.fetch<dynamic>(request));
        } catch (_) {
          refreshInFlight = null;
          // Refresh failure requires an interactive sign-in. Never loop 401s.
          await sessionStore.clearSession();
          ref.invalidate(authenticatedProvider);
          handler.next(error);
        }
      },
    ),
  );

  return dio;
});
