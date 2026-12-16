type AuthLike = {
  role?: string;
  permissions?: string[];
  canAccessCashDrawer?: boolean;
  canVoidOrders?: boolean;
  canViewSensitiveReports?: boolean;
};

export function hasPermission(user: AuthLike | null | undefined, code: string) {
  if (!user) return false;
  if (user.role === 'owner') return true;
  if (user.permissions?.includes(code)) return true;

  // Legacy JWT / boolean fallback during transition
  if (code === 'cash.drawer') return Boolean(user.canAccessCashDrawer);
  if (code === 'orders.void' || code === 'payments.refund') {
    return Boolean(user.canVoidOrders);
  }
  if (code === 'reports.sensitive') {
    return Boolean(user.canViewSensitiveReports);
  }
  return false;
}
