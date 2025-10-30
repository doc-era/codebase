import ApprovalWorkflow, {
  ApprovalWorkflowAttributes,
  ApprovalWorkflowStatus,
} from '../../src/database/models/approval-workflow.model';

export const buildApprovalWorkflow = ({
  data,
}: {
  data?: Partial<ApprovalWorkflowAttributes>;
} = {}) => {
  return ApprovalWorkflow.build({
    documentId: data?.documentId || '',
    documentVersionId: data?.documentVersionId || '',
    approvalPolicyId: data?.approvalPolicyId || '',
    status: data?.status || ApprovalWorkflowStatus.IN_PROGRESS,
    currentStepOrder: data?.currentStepOrder || 1,
    initiatedByMemberId: data?.initiatedByMemberId || '',
    completedAt: data?.completedAt || null,
    ...data,
  });
};

export const createApprovalWorkflow = async ({
  data,
}: {
  data?: Partial<ApprovalWorkflowAttributes>;
} = {}): Promise<ApprovalWorkflow> => {
  return await buildApprovalWorkflow({ data }).save();
};
