import { UserRole } from '../enums';

export const PERMISSION_DEFINITIONS = [
  { code: 'users.read', name: 'View users', module: 'users' },
  { code: 'users.write', name: 'Manage users', module: 'users' },
  { code: 'staff.read', name: 'View staff', module: 'staff' },
  { code: 'staff.write', name: 'Manage staff', module: 'staff' },
  { code: 'settings.read', name: 'View settings', module: 'settings' },
  { code: 'settings.write', name: 'Manage settings', module: 'settings' },
  { code: 'analytics.read', name: 'View analytics', module: 'analytics' },
  { code: 'reports.sensitive', name: 'View sensitive reports', module: 'reports' },
  { code: 'menu.read', name: 'View menu', module: 'menu' },
  { code: 'menu.write', name: 'Manage menu', module: 'menu' },
  { code: 'media.read', name: 'View media library', module: 'media' },
  { code: 'media.write', name: 'Upload and manage media', module: 'media' },
  { code: 'inventory.read', name: 'View inventory', module: 'inventory' },
  { code: 'inventory.write', name: 'Manage inventory', module: 'inventory' },
  { code: 'recipes.read', name: 'View recipes', module: 'recipes' },
  { code: 'recipes.write', name: 'Manage recipes', module: 'recipes' },
  { code: 'suppliers.read', name: 'View suppliers', module: 'suppliers' },
  { code: 'suppliers.write', name: 'Manage suppliers', module: 'suppliers' },
  { code: 'customers.read', name: 'View customers', module: 'customers' },
  { code: 'customers.write', name: 'Manage customers', module: 'customers' },
  { code: 'reservations.read', name: 'View reservations', module: 'reservations' },
  {
    code: 'reservations.write',
    name: 'Manage reservations',
    module: 'reservations',
  },
  { code: 'tables.read', name: 'View tables', module: 'tables' },
  { code: 'tables.write', name: 'Manage tables', module: 'tables' },
  { code: 'orders.read', name: 'View orders', module: 'orders' },
  { code: 'orders.write', name: 'Manage orders', module: 'orders' },
  { code: 'orders.discount', name: 'Apply discounts', module: 'orders' },
  { code: 'orders.void', name: 'Void order items', module: 'orders' },
  { code: 'payments.read', name: 'View payments', module: 'payments' },
  { code: 'payments.write', name: 'Take payments', module: 'payments' },
  { code: 'payments.refund', name: 'Refund payments', module: 'payments' },
  { code: 'cash.read', name: 'View cash sessions', module: 'cash' },
  { code: 'cash.write', name: 'Manage cash sessions', module: 'cash' },
  { code: 'cash.drawer', name: 'Access cash drawer', module: 'cash' },
  {
    code: 'waiter_float.read',
    name: 'View waiter floats',
    module: 'waiter_float',
  },
  {
    code: 'waiter_float.write',
    name: 'Manage waiter floats',
    module: 'waiter_float',
  },
  { code: 'kds.read', name: 'View kitchen display', module: 'kds' },
  { code: 'kds.write', name: 'Update kitchen tickets', module: 'kds' },
  {
    code: 'permissions.manage',
    name: 'Manage roles and permissions',
    module: 'permissions',
  },
] as const;

export type PermissionCode = (typeof PERMISSION_DEFINITIONS)[number]['code'];

export const ALL_PERMISSION_CODES: PermissionCode[] = PERMISSION_DEFINITIONS.map(
  (p) => p.code,
);

const OWNER_MANAGER: PermissionCode[] = [...ALL_PERMISSION_CODES];

const CASHIER: PermissionCode[] = [
  'menu.read',
  'media.read',
  'tables.read',
  'orders.read',
  'orders.write',
  'orders.discount',
  'payments.read',
  'payments.write',
  'cash.read',
  'cash.write',
  'cash.drawer',
  'waiter_float.read',
  'waiter_float.write',
  'customers.read',
  'customers.write',
  'reservations.read',
  'reservations.write',
  'kds.read',
];

const WAITER: PermissionCode[] = [
  'menu.read',
  'tables.read',
  'orders.read',
  'orders.write',
  'payments.read',
  'payments.write',
  'waiter_float.read',
  'customers.read',
  'customers.write',
  'reservations.read',
  'reservations.write',
  'kds.read',
  'kds.write',
];

const CHEF: PermissionCode[] = [
  'menu.read',
  'orders.read',
  'inventory.read',
  'recipes.read',
  'recipes.write',
  'kds.read',
  'kds.write',
];

const BARISTA: PermissionCode[] = [
  'menu.read',
  'orders.read',
  'kds.read',
  'kds.write',
];

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, PermissionCode[]> = {
  [UserRole.OWNER]: OWNER_MANAGER,
  [UserRole.MANAGER]: OWNER_MANAGER.filter((c) => c !== 'permissions.manage'),
  [UserRole.CASHIER]: CASHIER,
  [UserRole.WAITER]: WAITER,
  [UserRole.CHEF]: CHEF,
  [UserRole.BARISTA]: BARISTA,
};

/** Legacy boolean flags derived from permission codes. */
export function flagsFromPermissions(codes: string[]) {
  const set = new Set(codes);
  return {
    canAccessCashDrawer: set.has('cash.drawer'),
    canVoidOrders: set.has('orders.void') || set.has('payments.refund'),
    canViewSensitiveReports: set.has('reports.sensitive'),
  };
}

/** Map legacy boolean columns onto permission codes for migration backfill. */
export function codesFromLegacyFlags(
  role: UserRole,
  flags: {
    canAccessCashDrawer: boolean;
    canVoidOrders: boolean;
    canViewSensitiveReports: boolean;
  },
): string[] {
  const codes = new Set(DEFAULT_ROLE_PERMISSIONS[role] ?? []);
  if (flags.canAccessCashDrawer) codes.add('cash.drawer');
  else codes.delete('cash.drawer');

  if (flags.canVoidOrders) {
    codes.add('orders.void');
    codes.add('payments.refund');
  } else {
    codes.delete('orders.void');
    codes.delete('payments.refund');
  }

  if (flags.canViewSensitiveReports) codes.add('reports.sensitive');
  else codes.delete('reports.sensitive');

  return [...codes];
}
