import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr';
import { acquireStaffToken } from '../auth';

let connection: HubConnection | null = null;
let activeBranch: string | null = null;
export async function connectOrderHub(branchId: string, onEvent: (event: unknown) => void): Promise<() => Promise<void>> {
  if (!branchId) throw new Error('A selected branch is required before connecting to live order updates.');
  if (connection && activeBranch === branchId) {
    connection.off('OrderEvent');
    connection.on('OrderEvent', onEvent);
    return async () => { connection?.off('OrderEvent', onEvent); };
  }
  if (connection) { await connection.stop(); connection = null; }
  const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';
  const host = apiBase.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '');
  const hubUrl = host ? host + '/hubs/orders' : window.location.origin + '/hubs/orders';
  const current = new HubConnectionBuilder().withUrl(hubUrl, {
    accessTokenFactory: async () => (await acquireStaffToken()) ?? '',
  }).withAutomaticReconnect().configureLogging(import.meta.env.DEV ? LogLevel.Warning : LogLevel.Error).build();
  current.on('OrderEvent', onEvent);
  await current.start();
  await current.invoke('JoinBranch', branchId);
  connection = current;
  activeBranch = branchId;
  return async () => {
    current.off('OrderEvent', onEvent);
    if (connection === current) { await current.stop(); connection = null; activeBranch = null; }
  };
}
export async function disconnectOrderHub(): Promise<void> {
  if (connection) await connection.stop();
  connection = null; activeBranch = null;
}
