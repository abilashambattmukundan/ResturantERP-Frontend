export const endpoints = {
  health: { live: '/health/live', ready: '/health/ready' },
  identity: { me: '/identity/me', users: '/identity/users/' },
  organization: { current: '/organizations/current', license: '/organizations/current/license' },
  branches: '/branches/', applications: '/me/applications', applicationBranches: (app: string) => '/applications/' + app + '/branches',
  catalog: {
    categories: '/catalog/categories', units: '/catalog/units', taxProfiles: '/catalog/tax-profiles',
    products: '/catalog/products', product: (id: string) => '/catalog/products/' + id,
    prices: (id: string) => '/catalog/products/' + id + '/prices',
    resolvePrice: (id: string) => '/catalog/products/' + id + '/price',
    assortment: (branchId: string) => '/catalog/branches/' + branchId + '/assortment',
    batches: (branchId: string) => '/catalog/branches/' + branchId + '/batches',
  },
  orders: {
    create: (branchId: string) => '/branches/' + branchId + '/orders/',
    order: (id: string) => '/orders/' + id, confirm: (id: string) => '/orders/' + id + '/confirm',
    cancel: (id: string) => '/orders/' + id + '/cancel', payments: (id: string) => '/orders/' + id + '/payments',
  },
  kitchen: {
    tickets: (branchId: string) => '/branches/' + branchId + '/kitchen/tickets',
    status: (branchId: string, ticketId: string) => '/branches/' + branchId + '/kitchen/tickets/' + ticketId + '/status',
  },
  inventory: {
    balances: (branchId: string) => '/branches/' + branchId + '/inventory/balances',
    adjustments: (branchId: string) => '/branches/' + branchId + '/inventory/adjustments',
    transfers: (branchId: string) => '/branches/' + branchId + '/inventory/transfers',
    counts: (branchId: string) => '/branches/' + branchId + '/inventory/stock-counts',
    waste: (branchId: string) => '/branches/' + branchId + '/inventory/waste',
  },
  procurement: { suppliers: '/procurement/suppliers/', purchaseOrders: (branchId: string) => '/branches/' + branchId + '/procurement/purchase-orders/' },
  accountsPayable: { invoices: (branchId: string) => '/branches/' + branchId + '/accounts-payable/invoices', payments: (branchId: string) => '/branches/' + branchId + '/accounts-payable/payments' },
  accounting: {
    accounts: (branchId: string) => '/branches/' + branchId + '/accounting/accounts',
    journals: (branchId: string) => '/branches/' + branchId + '/accounting/journal-entries',
    trialBalance: (branchId: string) => '/branches/' + branchId + '/accounting/reports/trial-balance',
  },
  onlineOrdering: {
    create: (branchId: string) => '/public/branches/' + branchId + '/orders',
    payment: (branchId: string, orderId: string) => '/public/branches/' + branchId + '/orders/' + orderId + '/payments',
  },
  operationalMenu: (branchId: string) => '/branches/' + branchId + '/operations/menu',\n  tokenDisplay: (branchId: string) => '/branches/' + branchId + '/token-display/active-orders',\n  hrms: { root: '/hrms', branches: '/hrms/branches', overview: (branchId: string) => '/hrms/overview?branchId=' + branchId, employees: (branchId: string) => '/hrms/employees?branchId=' + branchId, attendance: (branchId: string) => '/hrms/my/attendance?branchId=' + branchId },
} as const;
