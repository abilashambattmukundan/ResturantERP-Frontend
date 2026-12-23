export const applicationCodes = [
  'management',
  'pos',
  'waiter',
  'kitchen',
  'token-display',
  'online-ordering',
  'operations',
  'hrms',
] as const;

export type ApplicationCode = (typeof applicationCodes)[number];

export function resolveApplicationCode(value?: string): ApplicationCode {
  const normalized = value?.trim().toLowerCase() || 'management';
  if ((applicationCodes as readonly string[]).includes(normalized)) {
    return normalized as ApplicationCode;
  }

  throw new Error(
    'Unsupported VITE_APP_CODE "' + normalized + '". Expected one of: ' + applicationCodes.join(', ') + '.',
  );
}
