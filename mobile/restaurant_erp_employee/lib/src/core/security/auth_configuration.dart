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
      issuer.isNotEmpty &&
      clientId.isNotEmpty &&
      redirectUrl.isNotEmpty;

  static const AuthConfiguration current = AuthConfiguration(
    issuer: String.fromEnvironment('AUTH_ISSUER'),
    clientId: String.fromEnvironment('AUTH_CLIENT_ID'),
    redirectUrl: String.fromEnvironment(
      'AUTH_REDIRECT_URL',
      defaultValue: 'com.restaurant.erp.employee:/oauthredirect',
    ),
    scopes: <String>['openid', 'profile', 'offline_access'],
  );
}
