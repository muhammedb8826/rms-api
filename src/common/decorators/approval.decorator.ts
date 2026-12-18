import { SetMetadata } from '@nestjs/common';

export type ApprovalAction =
  'refund' | 'discount' | 'void' | 'new-order' | 'order-status';
export const APPROVAL = 'rms.managerApproval';
export const RequireApproval = (action: ApprovalAction) =>
  SetMetadata(APPROVAL, action);
