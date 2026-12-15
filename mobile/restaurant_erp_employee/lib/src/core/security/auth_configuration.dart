class AuthConfiguration {
  const AuthConfiguration({
    required this.issuer,
    required this.clientId,
    required this.redirectUrl,
    required this.scopes,
  });

  final String issuer;
  final String clientId;
  final String redirectUrl;
  final List<String> scopes;

  bool get isConfigured =>
      issuer.isNotEmpty && clientId.isNotEmpty && redirectUrl.isNotEmpty;

  static final AuthConfiguration current = AuthConfiguration(
    issuer: const String.fromEnvironment('AUTH_ISSUER'),
    clientId: const String.fromEnvironment('AUTH_CLIENT_ID'),
    redirectUrl: const String.fromEnvironment(
      'AUTH_REDIRECT_URL',
      defaultValue: 'com.restaurant.erp.employee:/oauthredirect',
    ),
    scopes: <String>[
      'openid',
      'profile',
      'offline_access',
      if (const String.fromEnvironment('AUTH_API_SCOPE').isNotEmpty)
        const String.fromEnvironment('AUTH_API_SCOPE'),
    ],
  );
}
