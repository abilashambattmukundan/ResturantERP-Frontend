export const endpoints = {
  health: { live: '/health/live', ready: '/health/ready' },
  identity: { me: '/identity/me', users: '/identity/users/' },
  organization: { current: '/organizations/current', license: '/organizations/current/license' },
  branches: '/branches/',
  applicationBranches: (app: string) => '/applications/' + app + '/branches',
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
  cashierSession: (branchId: string) => '/branches/' + branchId + '/pos/cashier-session',
  posPayment: (branchId: string, orderId: string) =>
    '/branches/' + branchId + '/pos/cashier-session/orders/' + orderId + '/payments',
  posRefunds: (branchId: string, paymentId: string) =>
    '/branches/' + branchId + '/pos/cashier-session/payments/' + paymentId + '/refund-requests',
  posRefundDecision: (branchId: string, paymentId: string, refundRequestId: string, decision: 'approve' | 'reject') =>
    '/branches/' + branchId + '/pos/cashier-session/payments/' + paymentId + '/refund-requests/' + refundRequestId + '/' + decision,
  posRefundSettlement: (branchId: string, paymentId: string, refundRequestId: string, method: 'cash' | 'provider') =>
    '/branches/' + branchId + '/pos/cashier-session/payments/' + paymentId + '/refund-requests/' + refundRequestId + '/settle-' + method,
  posRefundReconcile: (branchId: string, paymentId: string, refundRequestId: string) =>
    '/branches/' + branchId + '/pos/cashier-session/payments/' + paymentId + '/refund-requests/' + refundRequestId + '/reconcile-provider',
  kitchen: {
    stations: (branchId: string) => '/branches/' + branchId + '/kitchen/stations',
    productRoutes: (branchId: string) => '/branches/' + branchId + '/kitchen/product-routes',
    productStation: (branchId: string, productId: string) => '/branches/' + branchId + '/kitchen/products/' + productId + '/station',
    tickets: (branchId: string) => '/branches/' + branchId + '/kitchen/tickets',
    dispatchBoard: (branchId: string) => '/branches/' + branchId + '/kitchen/dispatch-board',
    recipes: (branchId: string) => '/branches/' + branchId + '/kitchen/recipes',
    recipeCost: (branchId: string, productId: string) => '/branches/' + branchId + '/kitchen/recipes/' + productId + '/cost',
    recipeVersions: (branchId: string, productId: string) => '/branches/' + branchId + '/kitchen/recipes/' + productId + '/versions',
    activateRecipeVersion: (branchId: string, productId: string, versionId: string) => '/branches/' + branchId + '/kitchen/recipes/' + productId + '/versions/' + versionId + '/activate',
    wasteCategories: (branchId: string) => '/branches/' + branchId + '/kitchen/waste/categories',
    wasteBatches: (branchId: string) => '/branches/' + branchId + '/kitchen/waste/batches',
    waste: (branchId: string) => '/branches/' + branchId + '/kitchen/waste',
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
  operationalMenu: (branchId: string) => '/branches/' + branchId + '/operations/menu',
  tokenDisplay: (branchId: string) => '/branches/' + branchId + '/token-display/active-orders',
  onlineOrdering: {
    menu: (branchId: string) => '/public/branches/' + branchId + '/menu',
    create: (branchId: string) => '/public/branches/' + branchId + '/orders',
    payment: (branchId: string, orderId: string) => '/public/branches/' + branchId + '/orders/' + orderId + '/payments',
    status: (branchId: string, orderId: string) => '/public/branches/' + branchId + '/orders/' + orderId + '/status',
  },
  hrms: { root: '/hrms', branches: '/hrms/branches', overview: (branchId: string) => '/hrms/overview?branchId=' + branchId, employees: (branchId: string) => '/hrms/employees?branchId=' + branchId, attendance: (branchId: string) => '/hrms/my/attendance?branchId=' + branchId },
} as const;
