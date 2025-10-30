import ApprovalPolicyStep, {
  ApprovalPolicyStepAttributes,
} from '../../src/database/models/approval-policy-step.model';

export const buildApprovalPolicyStep = ({
  data,
}: {
  data?: Partial<ApprovalPolicyStepAttributes>;
} = {}) => {
  return ApprovalPolicyStep.build({
    approvalPolicyId: data?.approvalPolicyId || '',
    stepOrder: 1,
    stepName: 'Test Step',
    approverRoleIds: [],
    isRequired: true,
    slaHours: null,
    ...data,
  });
};

export const createApprovalPolicyStep = async ({
  data,
}: {
  data?: Partial<ApprovalPolicyStepAttributes>;
} = {}): Promise<ApprovalPolicyStep> => {
  return await buildApprovalPolicyStep({ data }).save();
};
