import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { ListPendingApprovalsUseCase } from './list-pending-approvals.useCase';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';
import { createOrganizationMemberRole } from '../../../../../../../tests/factories/organizationMemberRole.factory';
import { createApprovalPolicy } from '../../../../../../../tests/factories/approval-policy.factory';
import { createApprovalPolicyStep } from '../../../../../../../tests/factories/approval-policy-step.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createApprovalWorkflow } from '../../../../../../../tests/factories/approval-workflow.factory';
import { createApprovalWorkflowStep } from '../../../../../../../tests/factories/approval-workflow-step.factory';
import { createApprovalAction } from '../../../../../../../tests/factories/approval-action.factory';
import { ApprovalWorkflowStatus } from '../../../../../../database/models/approval-workflow.model';
import { ApprovalWorkflowStepStatus } from '../../../../../../database/models/approval-workflow-step.model';
import { ApprovalActionType } from '../../../../../../database/models/approval-action.model';
import { randomUUID } from 'node:crypto';

describe('ListPendingApprovalsUseCase', () => {
  let module: TestingModule;
  let useCase: ListPendingApprovalsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListPendingApprovalsUseCase],
    }).compile();

    useCase = module.get<ListPendingApprovalsUseCase>(
      ListPendingApprovalsUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list pending approvals for a member with required roles', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Approver' },
      });

      await createOrganizationMemberRole({
        data: {
          organizationMemberId: member.id,
          organizationRoleId: role.id,
          assignedByMemberId: member.id,
        },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      const policyStep = await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role.id],
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          uploadedBy: user.id,
        },
      });

      const documentVersion = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
          versionNumber: 1,
        },
      });

      const workflow = await createApprovalWorkflow({
        data: {
          documentId: document.id,
          documentVersionId: documentVersion.id,
          approvalPolicyId: policy.id,
          status: ApprovalWorkflowStatus.IN_PROGRESS,
          currentStepOrder: 1,
          initiatedByMemberId: member.id,
        },
      });

      const workflowStep = await createApprovalWorkflowStep({
        data: {
          approvalWorkflowId: workflow.id,
          approvalPolicyStepId: policyStep.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role.id],
          status: ApprovalWorkflowStepStatus.PENDING,
          isRequired: true,
          slaHours: null,
          dueAt: null,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        page: 1,
        limit: 10,
      });

      expect(result.workflows).toHaveLength(1);
      expect(result.workflows[0].id).toBe(workflow.id);
      expect(result.workflows[0].status).toBe(
        ApprovalWorkflowStatus.IN_PROGRESS,
      );
      expect(result.workflows[0].currentStepOrder).toBe(1);
      expect(result.workflows[0].document.id).toBe(document.id);
      expect(result.workflows[0].document.name).toBe('Test Document');
      expect(result.workflows[0].policy.id).toBe(policy.id);
      expect(result.workflows[0].policy.name).toBe('Test Policy');
      expect(result.workflows[0].currentStep.id).toBe(workflowStep.id);
      expect(result.workflows[0].currentStep.stepOrder).toBe(1);
      expect(result.workflows[0].currentStep.stepName).toBe('Step 1');
      expect(result.workflows[0].initiatedBy.id).toBe(member.id);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.limit).toBe(10);
      expect(result.pagination.total).toBe(1);
      expect(result.pagination.totalPages).toBe(1);
    });

    it('should return empty array if member does not exist', async () => {
      const organization = await createOrganization();

      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: randomUUID(),
        page: 1,
        limit: 10,
      });

      expect(result.workflows).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
    });

    it('should return empty array if member has no roles', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        page: 1,
        limit: 10,
      });

      expect(result.workflows).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
    });

    it('should filter out steps where member already took action', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Approver' },
      });

      await createOrganizationMemberRole({
        data: {
          organizationMemberId: member.id,
          organizationRoleId: role.id,
          assignedByMemberId: member.id,
        },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      const policyStep = await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role.id],
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          uploadedBy: user.id,
        },
      });

      const documentVersion = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
          versionNumber: 1,
        },
      });

      const workflow = await createApprovalWorkflow({
        data: {
          documentId: document.id,
          documentVersionId: documentVersion.id,
          approvalPolicyId: policy.id,
          status: ApprovalWorkflowStatus.IN_PROGRESS,
          currentStepOrder: 1,
          initiatedByMemberId: member.id,
        },
      });

      const workflowStep = await createApprovalWorkflowStep({
        data: {
          approvalWorkflowId: workflow.id,
          approvalPolicyStepId: policyStep.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role.id],
          status: ApprovalWorkflowStepStatus.PENDING,
          isRequired: true,
          slaHours: null,
          dueAt: null,
        },
      });

      // Member already took action on this step
      await createApprovalAction({
        data: {
          approvalWorkflowStepId: workflowStep.id,
          approverMemberId: member.id,
          action: ApprovalActionType.APPROVED,
          actionAt: new Date(),
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        page: 1,
        limit: 10,
      });

      expect(result.workflows).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
    });

    it('should apply pagination correctly', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Approver' },
      });

      await createOrganizationMemberRole({
        data: {
          organizationMemberId: member.id,
          organizationRoleId: role.id,
          assignedByMemberId: member.id,
        },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      const policyStep = await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role.id],
        },
      });

      // Create 3 workflows
      for (let i = 0; i < 3; i++) {
        const document = await createDocument({
          data: {
            organizationId: organization.id,
            name: `Test Document ${i + 1}`,
            createdByUserId: user.id,
          },
        });

        const storageFile = await createStorageFile({
          data: {
            organizationId: organization.id,
            uploadedBy: user.id,
          },
        });

        const documentVersion = await createDocumentVersion({
          data: {
            documentId: document.id,
            storageFileId: storageFile.id,
            uploadedByUserId: user.id,
            versionNumber: 1,
          },
        });

        const workflow = await createApprovalWorkflow({
          data: {
            documentId: document.id,
            documentVersionId: documentVersion.id,
            approvalPolicyId: policy.id,
            status: ApprovalWorkflowStatus.IN_PROGRESS,
            currentStepOrder: 1,
            initiatedByMemberId: member.id,
          },
        });

        await createApprovalWorkflowStep({
          data: {
            approvalWorkflowId: workflow.id,
            approvalPolicyStepId: policyStep.id,
            stepOrder: 1,
            stepName: 'Step 1',
            approverRoleIds: [role.id],
            status: ApprovalWorkflowStepStatus.PENDING,
            isRequired: true,
            slaHours: null,
            dueAt: null,
          },
        });
      }

      // Get first page with limit 2
      const resultPage1 = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        page: 1,
        limit: 2,
      });

      expect(resultPage1.workflows).toHaveLength(2);
      expect(resultPage1.pagination.page).toBe(1);
      expect(resultPage1.pagination.limit).toBe(2);
      expect(resultPage1.pagination.total).toBe(3);
      expect(resultPage1.pagination.totalPages).toBe(2);

      // Get second page with limit 2
      const resultPage2 = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        page: 2,
        limit: 2,
      });

      expect(resultPage2.workflows).toHaveLength(1);
      expect(resultPage2.pagination.page).toBe(2);
      expect(resultPage2.pagination.limit).toBe(2);
      expect(resultPage2.pagination.total).toBe(3);
      expect(resultPage2.pagination.totalPages).toBe(2);
    });

    it('should not include workflows that are not IN_PROGRESS', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Approver' },
      });

      await createOrganizationMemberRole({
        data: {
          organizationMemberId: member.id,
          organizationRoleId: role.id,
          assignedByMemberId: member.id,
        },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      const policyStep = await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role.id],
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          uploadedBy: user.id,
        },
      });

      const documentVersion = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
          versionNumber: 1,
        },
      });

      // Create workflow with APPROVED status
      const workflow = await createApprovalWorkflow({
        data: {
          documentId: document.id,
          documentVersionId: documentVersion.id,
          approvalPolicyId: policy.id,
          status: ApprovalWorkflowStatus.APPROVED,
          currentStepOrder: 1,
          initiatedByMemberId: member.id,
        },
      });

      await createApprovalWorkflowStep({
        data: {
          approvalWorkflowId: workflow.id,
          approvalPolicyStepId: policyStep.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role.id],
          status: ApprovalWorkflowStepStatus.PENDING,
          isRequired: true,
          slaHours: null,
          dueAt: null,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        page: 1,
        limit: 10,
      });

      expect(result.workflows).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
    });

    it('should not include steps that are not PENDING', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Approver' },
      });

      await createOrganizationMemberRole({
        data: {
          organizationMemberId: member.id,
          organizationRoleId: role.id,
          assignedByMemberId: member.id,
        },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      const policyStep = await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role.id],
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          uploadedBy: user.id,
        },
      });

      const documentVersion = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
          versionNumber: 1,
        },
      });

      const workflow = await createApprovalWorkflow({
        data: {
          documentId: document.id,
          documentVersionId: documentVersion.id,
          approvalPolicyId: policy.id,
          status: ApprovalWorkflowStatus.IN_PROGRESS,
          currentStepOrder: 1,
          initiatedByMemberId: member.id,
        },
      });

      // Create step with APPROVED status
      await createApprovalWorkflowStep({
        data: {
          approvalWorkflowId: workflow.id,
          approvalPolicyStepId: policyStep.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role.id],
          status: ApprovalWorkflowStepStatus.APPROVED,
          isRequired: true,
          slaHours: null,
          dueAt: null,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        page: 1,
        limit: 10,
      });

      expect(result.workflows).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
    });

    it('should not include workflows where member does not have required role', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role1 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 1' },
      });

      const role2 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 2' },
      });

      // Member has role1
      await createOrganizationMemberRole({
        data: {
          organizationMemberId: member.id,
          organizationRoleId: role1.id,
          assignedByMemberId: member.id,
        },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      // Step requires role2
      const policyStep = await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role2.id],
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          uploadedBy: user.id,
        },
      });

      const documentVersion = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
          versionNumber: 1,
        },
      });

      const workflow = await createApprovalWorkflow({
        data: {
          documentId: document.id,
          documentVersionId: documentVersion.id,
          approvalPolicyId: policy.id,
          status: ApprovalWorkflowStatus.IN_PROGRESS,
          currentStepOrder: 1,
          initiatedByMemberId: member.id,
        },
      });

      await createApprovalWorkflowStep({
        data: {
          approvalWorkflowId: workflow.id,
          approvalPolicyStepId: policyStep.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role2.id],
          status: ApprovalWorkflowStepStatus.PENDING,
          isRequired: true,
          slaHours: null,
          dueAt: null,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        page: 1,
        limit: 10,
      });

      expect(result.workflows).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
    });
  });
});
