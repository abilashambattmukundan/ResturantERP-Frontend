export function validateApiBaseUrl(
  value: string | undefined,
  label: string,
  mode: string,
): string {
  const normalized = value?.trim() || '/api/v1';

  if (normalized.startsWith('/')) {
    if (normalized.startsWith('//')) {
      throw new Error(label + ' must be a same-origin path or an absolute API URL, not a protocol-relative URL.');
    }
    return normalized;
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error(label + ' must be an absolute URL or a path beginning with /.');
  }

  if (parsed.username || parsed.password) {
    throw new Error(label + ' must not embed credentials in the URL.');
  }

  if (mode === 'production' && parsed.protocol !== 'https:') {
    throw new Error(label + ' must use HTTPS in production.');
  }

  if (mode !== 'production' && !['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(label + ' must use HTTP or HTTPS.');
  }

  return normalized.replace(/\/+$/, '');
}

export type PlatformAdminBuildConfig = {
  apiBaseUrl: string;
  tenantId: string;
  clientId: string;
  authority: string;
  scopes: string;
};

export function validatePlatformAdminBuildConfig(
  config: PlatformAdminBuildConfig,
  mode: string,
): void {
  const values = [
    config.apiBaseUrl,
    config.tenantId,
    config.clientId,
    config.authority,
    config.scopes,
  ];
  const configuredCount = values.filter((value) => value.trim().length > 0).length;

  if (configuredCount === 0) return;

  if (configuredCount !== values.length) {
    throw new Error(
      'Platform administrator build settings are partial. Configure the provisioner API URL, Entra tenant, client, authority and scopes together, or leave all five empty.',
    );
  }

  validateApiBaseUrl(config.apiBaseUrl, 'VITE_PLATFORM_ADMIN_API_BASE_URL', mode);

  let authority: URL;
  try {
    authority = new URL(config.authority);
  } catch {
    throw new Error('VITE_PLATFORM_ADMIN_ENTRA_AUTHORITY must be an absolute HTTPS URL.');
  }

  if (mode === 'production' && authority.protocol !== 'https:') {
    throw new Error('VITE_PLATFORM_ADMIN_ENTRA_AUTHORITY must use HTTPS in production.');
  }
}
