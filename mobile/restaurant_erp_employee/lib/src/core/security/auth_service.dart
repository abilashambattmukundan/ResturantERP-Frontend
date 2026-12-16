import 'package:flutter_appauth/flutter_appauth.dart';

import 'auth_configuration.dart';
import 'session_store.dart';

class AuthService {
  AuthService({
    required FlutterAppAuth appAuth,
    required SessionStore sessionStore,
    required AuthConfiguration configuration,
  })  : _appAuth = appAuth,
        _sessionStore = sessionStore,
        _configuration = configuration;

  final FlutterAppAuth _appAuth;
  final SessionStore _sessionStore;
  final AuthConfiguration _configuration;

  Future<void> signIn() async {
    _ensureConfigured();
    final result = await _appAuth.authorizeAndExchangeCode(
      AuthorizationTokenRequest(
        _configuration.clientId,
        _configuration.redirectUrl,
        issuer: _configuration.issuer,
        scopes: _configuration.scopes,
      ),
    );
    final accessToken = result.accessToken;
    if (accessToken == null || accessToken.isEmpty) {
      throw StateError('The identity provider did not return an access token.');
    }
    await _sessionStore.saveIdentityScopeFromToken(accessToken);
    await _sessionStore.saveAccessToken(accessToken);
    final refreshToken = result.refreshToken;
    if (refreshToken != null && refreshToken.isNotEmpty) {
      await _sessionStore.saveRefreshToken(refreshToken);
    }
    final idToken = result.idToken;
    if (idToken != null && idToken.isNotEmpty) {
      await _sessionStore.saveIdToken(idToken);
    }
  }

  Future<void> signOut() async {
    try {
      final idToken = await _sessionStore.readIdToken();
      if (idToken != null && idToken.isNotEmpty && _configuration.isConfigured) {
        await _appAuth.endSession(
          EndSessionRequest(
            idTokenHint: idToken,
            postLogoutRedirectUrl: _configuration.redirectUrl,
            issuer: _configuration.issuer,
          ),
        );
      }
    } catch (_) {
      // Local sign-out must still complete if the identity provider is unreachable.
    } finally {
      await _sessionStore.clearSession();
    }
  }

  void _ensureConfigured() {
    if (!_configuration.isConfigured) {
      throw StateError(
        'Set AUTH_ISSUER, AUTH_CLIENT_ID and AUTH_REDIRECT_URL at build time.',
      );
    }
  }
}
