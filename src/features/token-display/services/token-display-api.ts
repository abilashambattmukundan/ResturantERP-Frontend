import { api, publicApi } from '../../../lib/api';

export interface TokenDisplayDevice {
  id: string;
  branchId: string;
  name: string;
  isActive: boolean;
  createdAtUtc: string;
  lastSeenAtUtc?: string | null;
  lastRotatedAtUtc: string;
  credentialExpiresAtUtc: string;
  revokedAtUtc?: string | null;
}

export interface ProvisionTokenDisplayDeviceResponse extends TokenDisplayDevice {
  /** Returned once. Store securely on the kiosk; never log or persist in application data. */
  credential: string;
}

export interface TokenDisplayScreenSettings {
  branchId: string;
  headerText: string;
  subheaderText: string;
  footerText: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  layoutStyle: 'grid' | 'list';
  showEstimatedWait: boolean;
  estimatedWaitMinutes: number;
  refreshIntervalSeconds: number;
  updatedAtUtc: string;
}

export type TokenDisplayScreenSettingsRequest = Omit<TokenDisplayScreenSettings, 'branchId' | 'updatedAtUtc'>;

export interface TokenDisplayPublicOrder {
  orderNumber: string;
  status: string;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export const tokenDisplayService = {
  branches: async (applicationCode: string) =>
    (await api.get('/applications/' + applicationCode + '/branches')).data,

  tokenDisplayOrders: async (branchId: string) =>
    (await api.get('/branches/' + branchId + '/token-display/active-orders')).data,

  listDevices: async (branchId: string) =>
    (await api.get<{ branchId: string; devices: TokenDisplayDevice[] }>(
      '/branches/' + branchId + '/token-display/devices',
    )).data,

  provisionDevice: async (branchId: string, name: string) =>
    (await api.post<ProvisionTokenDisplayDeviceResponse>(
      '/branches/' + branchId + '/token-display/devices',
      { name },
    )).data,

  rotateDeviceCredential: async (branchId: string, deviceId: string) =>
    (await api.post<ProvisionTokenDisplayDeviceResponse>(
      '/branches/' + branchId + '/token-display/devices/' + deviceId + '/rotate',
    )).data,

  revokeDevice: async (branchId: string, deviceId: string) =>
    api.patch('/branches/' + branchId + '/token-display/devices/' + deviceId + '/revoke'),

  getScreenSettings: async (branchId: string) =>
    (await api.get<TokenDisplayScreenSettings>('/branches/' + branchId + '/token-display/settings')).data,

  updateScreenSettings: async (branchId: string, settings: TokenDisplayScreenSettingsRequest) =>
    (await api.put<TokenDisplayScreenSettings>(
      '/branches/' + branchId + '/token-display/settings',
      settings,
    )).data,

  publicOrders: async (branchId: string, credential: string) =>
    (await publicApi.get<{ branchId: string; generatedAtUtc: string; settings: TokenDisplayScreenSettings; orders: TokenDisplayPublicOrder[] }>(
      '/public/branches/' + branchId + '/token-display/orders',
      { headers: { 'X-Token-Display-Key': credential } },
    )).data,
};
