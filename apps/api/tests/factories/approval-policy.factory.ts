import ApprovalPolicy, {
  ApprovalPolicyAttributes,
  ApprovalPolicyTriggerType,
} from '../../src/database/models/approval-policy.model';

export const buildApprovalPolicy = ({
  data,
}: {
  data?: Partial<ApprovalPolicyAttributes>;
} = {}) => {
  return ApprovalPolicy.build({
    organizationId: data?.organizationId || '',
    name: 'Test Approval Policy',
    description: 'Test approval policy description',
    isActive: true,
    triggerType: ApprovalPolicyTriggerType.MANUAL,
    documentTypes: null,
    createdByMemberId: data?.createdByMemberId || '',
    ...data,
  });
};

export const createApprovalPolicy = async ({
  data,
}: {
  data?: Partial<ApprovalPolicyAttributes>;
} = {}): Promise<ApprovalPolicy> => {
  return await buildApprovalPolicy({ data }).save();
};
