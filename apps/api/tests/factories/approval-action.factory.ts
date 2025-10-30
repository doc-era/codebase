import ApprovalAction, {
  ApprovalActionAttributes,
  ApprovalActionType,
} from '../../src/database/models/approval-action.model';

export const buildApprovalAction = ({
  data,
}: {
  data?: Partial<ApprovalActionAttributes>;
} = {}) => {
  return ApprovalAction.build({
    approvalWorkflowStepId: data?.approvalWorkflowStepId || '',
    approverMemberId: data?.approverMemberId || '',
    action: data?.action || ApprovalActionType.APPROVED,
    comment: data?.comment || null,
    actionAt: data?.actionAt || new Date(),
    ...data,
  });
};

export const createApprovalAction = async ({
  data,
}: {
  data?: Partial<ApprovalActionAttributes>;
} = {}): Promise<ApprovalAction> => {
  return await buildApprovalAction({ data }).save();
};
