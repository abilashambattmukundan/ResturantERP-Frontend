export type ModuleRouteTarget =
  | 'management-overview'
  | 'organization-overview'
  | 'branch-management'
  | 'identity-users'
  | 'application-licensing'
  | 'product-catalogue'
  | 'dining-configuration'
  | 'management-inventory'
  | 'management-orders'
  | 'management-payments'
  | 'management-reports'
  | 'pos-register'
  | 'pos-active-orders'
  | 'pos-payments'
  | 'pos-receipts'
  | 'pos-cash-sessions'
  | 'waiter-floor'
  | 'waiter-order'
  | 'waiter-guest-requests'
  | 'kitchen-queue'
  | 'kitchen-completed'
  | 'kitchen-stations'
  | 'token-display'
  | 'token-display-settings'
  | 'operations-pulse'
  | 'operations-shifts'
  | 'operations-procurement'
  | 'operations-inventory'
  | 'operations-accounts-payable'
  | 'operations-accounting'
  | 'operations-bank-reconciliation'
  | 'operations-payment-settlements'
  | 'hrms-overview'
  | 'hrms-employees'
  | 'hrms-attendance'
  | 'hrms-leave'
  | 'hrms-manpower'
  | 'hrms-recruitment'
  | 'hrms-shifts'
  | 'hrms-payroll'
  | 'hrms-payouts';

const routes: Record<string, Record<string, ModuleRouteTarget>> = {
  management: {
    overview: 'management-overview',
    organizations: 'organization-overview',
    branches: 'branch-management',
    users: 'identity-users',
    applications: 'application-licensing',
    subscriptions: 'application-licensing',
    catalogue: 'product-catalogue',
    dining: 'dining-configuration',
    inventory: 'management-inventory',
    orders: 'management-orders',
    payments: 'management-payments',
    reports: 'management-reports',
  },
  pos: {
    register: 'pos-register',
    orders: 'pos-active-orders',
    payments: 'pos-payments',
    receipts: 'pos-receipts',
    'cash-sessions': 'pos-cash-sessions',
  },
  waiter: {
    floor: 'waiter-floor',
    'take-order': 'waiter-order',
    tables: 'waiter-floor',
    requests: 'waiter-guest-requests',
  },
  kitchen: {
    queue: 'kitchen-queue',
    completed: 'kitchen-completed',
    stations: 'kitchen-stations',
  },
  'token-display': {
    preparing: 'token-display',
    ready: 'token-display',
    settings: 'token-display-settings',
  },
  operations: {
    pulse: 'operations-pulse',
    shifts: 'operations-shifts',
    procurement: 'operations-procurement',
    stock: 'operations-inventory',
    'accounts-payable': 'operations-accounts-payable',
    accounting: 'operations-accounting',
    'bank-reconciliation': 'operations-bank-reconciliation',
    'payment-settlements': 'operations-payment-settlements',
  },
  hrms: {
    overview: 'hrms-overview',
    employees: 'hrms-employees',
    attendance: 'hrms-attendance',
    leave: 'hrms-leave',
    manpower: 'hrms-manpower',
    recruitment: 'hrms-recruitment',
    shifts: 'hrms-shifts',
    payroll: 'hrms-payroll',
    payouts: 'hrms-payouts',
  },
};

export function resolveModuleRouteTarget(appCode: string, moduleId: string): ModuleRouteTarget | null {
  return routes[appCode]?.[moduleId] ?? null;
}

export function getModuleRouteEntries(appCode: string): ReadonlyArray<readonly [string, ModuleRouteTarget]> {
  return Object.entries(routes[appCode] ?? {});
}
