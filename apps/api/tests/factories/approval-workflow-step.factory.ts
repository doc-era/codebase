import ApprovalWorkflowStep, {
  ApprovalWorkflowStepAttributes,
  ApprovalWorkflowStepStatus,
} from '../../src/database/models/approval-workflow-step.model';

export const buildApprovalWorkflowStep = ({
  data,
}: {
  data?: Partial<ApprovalWorkflowStepAttributes>;
} = {}) => {
  return ApprovalWorkflowStep.build({
    approvalWorkflowId: data?.approvalWorkflowId || '',
    approvalPolicyStepId: data?.approvalPolicyStepId || '',
    stepOrder: data?.stepOrder || 1,
    stepName: data?.stepName || 'Test Step',
    approverRoleIds: data?.approverRoleIds || [],
    status: data?.status || ApprovalWorkflowStepStatus.PENDING,
    isRequired: data?.isRequired !== undefined ? data.isRequired : true,
    slaHours: data?.slaHours || null,
    dueAt: data?.dueAt || null,
    completedAt: data?.completedAt || null,
    ...data,
  });
};

export const createApprovalWorkflowStep = async ({
  data,
}: {
  data?: Partial<ApprovalWorkflowStepAttributes>;
} = {}): Promise<ApprovalWorkflowStep> => {
  return await buildApprovalWorkflowStep({ data }).save();
};
