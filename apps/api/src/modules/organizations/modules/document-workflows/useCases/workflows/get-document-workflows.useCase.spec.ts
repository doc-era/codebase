import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetDocumentWorkflowsUseCase } from './get-document-workflows.useCase';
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

describe('GetDocumentWorkflowsUseCase', () => {
  let module: TestingModule;
  let useCase: GetDocumentWorkflowsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GetDocumentWorkflowsUseCase],
    }).compile();

    useCase = module.get<GetDocumentWorkflowsUseCase>(
      GetDocumentWorkflowsUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should return workflows for a document', async () => {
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
          slaHours: 24,
          dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      const result = await useCase.execute({
        documentId: document.id,
        organizationId: organization.id,
      });

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(workflow.id);
      expect(result[0].status).toBe(ApprovalWorkflowStatus.IN_PROGRESS);
      expect(result[0].currentStepOrder).toBe(1);
      expect(result[0].policy.id).toBe(policy.id);
      expect(result[0].policy.name).toBe('Test Policy');
      expect(result[0].initiatedBy.id).toBe(member.id);
      expect(result[0].initiatedBy.name).toBe(
        `${user.firstName} ${user.lastName}`,
      );
      expect(result[0].steps).toHaveLength(1);
      expect(result[0].steps[0].id).toBe(workflowStep.id);
      expect(result[0].steps[0].stepOrder).toBe(1);
      expect(result[0].steps[0].stepName).toBe('Step 1');
      expect(result[0].steps[0].status).toBe(
        ApprovalWorkflowStepStatus.PENDING,
      );
      expect(result[0].steps[0].isRequired).toBe(true);
      expect(result[0].steps[0].actions).toHaveLength(0);
    });

    it('should return workflows with actions', async () => {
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
          status: ApprovalWorkflowStatus.APPROVED,
          currentStepOrder: 1,
          initiatedByMemberId: member.id,
          completedAt: new Date(),
        },
      });

      const workflowStep = await createApprovalWorkflowStep({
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
          completedAt: new Date(),
        },
      });

      const action = await createApprovalAction({
        data: {
          approvalWorkflowStepId: workflowStep.id,
          approverMemberId: member.id,
          action: ApprovalActionType.APPROVED,
          comment: 'Looks good',
          actionAt: new Date(),
        },
      });

      const result = await useCase.execute({
        documentId: document.id,
        organizationId: organization.id,
      });

      expect(result).toHaveLength(1);
      expect(result[0].status).toBe(ApprovalWorkflowStatus.APPROVED);
      expect(result[0].completedAt).toBeDefined();
      expect(result[0].steps[0].status).toBe(
        ApprovalWorkflowStepStatus.APPROVED,
      );
      expect(result[0].steps[0].completedAt).toBeDefined();
      expect(result[0].steps[0].actions).toHaveLength(1);
      expect(result[0].steps[0].actions[0].id).toBe(action.id);
      expect(result[0].steps[0].actions[0].action).toBe(
        ApprovalActionType.APPROVED,
      );
      expect(result[0].steps[0].actions[0].comment).toBe('Looks good');
      expect(result[0].steps[0].actions[0].approver.id).toBe(member.id);
      expect(result[0].steps[0].actions[0].approver.name).toBe(
        `${user.firstName} ${user.lastName}`,
      );
    });

    it('should return multiple workflows ordered by createdAt DESC', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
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
          approverRoleIds: [],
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

      const documentVersion1 = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
          versionNumber: 1,
        },
      });

      // Create first workflow
      const workflow1 = await createApprovalWorkflow({
        data: {
          documentId: document.id,
          documentVersionId: documentVersion1.id,
          approvalPolicyId: policy.id,
          status: ApprovalWorkflowStatus.APPROVED,
          currentStepOrder: 1,
          initiatedByMemberId: member.id,
          completedAt: new Date(),
        },
      });

      await createApprovalWorkflowStep({
        data: {
          approvalWorkflowId: workflow1.id,
          approvalPolicyStepId: policyStep.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [],
          status: ApprovalWorkflowStepStatus.APPROVED,
          isRequired: true,
          slaHours: null,
          dueAt: null,
        },
      });

      // Wait a bit to ensure different timestamps
      await new Promise((resolve) => setTimeout(resolve, 10));

      const documentVersion2 = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
          versionNumber: 2,
        },
      });

      // Create second workflow (more recent)
      const workflow2 = await createApprovalWorkflow({
        data: {
          documentId: document.id,
          documentVersionId: documentVersion2.id,
          approvalPolicyId: policy.id,
          status: ApprovalWorkflowStatus.IN_PROGRESS,
          currentStepOrder: 1,
          initiatedByMemberId: member.id,
        },
      });

      await createApprovalWorkflowStep({
        data: {
          approvalWorkflowId: workflow2.id,
          approvalPolicyStepId: policyStep.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [],
          status: ApprovalWorkflowStepStatus.PENDING,
          isRequired: true,
          slaHours: null,
          dueAt: null,
        },
      });

      const result = await useCase.execute({
        documentId: document.id,
        organizationId: organization.id,
      });

      expect(result).toHaveLength(2);
      // Most recent workflow should be first
      expect(result[0].id).toBe(workflow2.id);
      expect(result[1].id).toBe(workflow1.id);
    });

    it('should return empty array if document has no workflows', async () => {
      const organization = await createOrganization();
      const user = await createUser();

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const result = await useCase.execute({
        documentId: document.id,
        organizationId: organization.id,
      });

      expect(result).toHaveLength(0);
    });

    it('should return workflows with multiple steps ordered by stepOrder', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      const policyStep1 = await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [],
        },
      });

      const policyStep2 = await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 2,
          stepName: 'Step 2',
          approverRoleIds: [],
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
          approvalPolicyStepId: policyStep1.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [],
          status: ApprovalWorkflowStepStatus.APPROVED,
          isRequired: true,
          slaHours: null,
          dueAt: null,
        },
      });

      await createApprovalWorkflowStep({
        data: {
          approvalWorkflowId: workflow.id,
          approvalPolicyStepId: policyStep2.id,
          stepOrder: 2,
          stepName: 'Step 2',
          approverRoleIds: [],
          status: ApprovalWorkflowStepStatus.PENDING,
          isRequired: true,
          slaHours: null,
          dueAt: null,
        },
      });

      const result = await useCase.execute({
        documentId: document.id,
        organizationId: organization.id,
      });

      expect(result).toHaveLength(1);
      expect(result[0].steps).toHaveLength(2);
      expect(result[0].steps[0].stepOrder).toBe(1);
      expect(result[0].steps[0].stepName).toBe('Step 1');
      expect(result[0].steps[1].stepOrder).toBe(2);
      expect(result[0].steps[1].stepName).toBe('Step 2');
    });
  });

  describe('Failure Cases', () => {
    it('should throw NotFoundException if document does not exist', async () => {
      const organization = await createOrganization();

      await expect(
        useCase.execute({
          documentId: randomUUID(),
          organizationId: organization.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });

    it('should throw NotFoundException if document belongs to different organization', async () => {
      const organization1 = await createOrganization();
      const organization2 = await createOrganization();
      const user = await createUser();

      const document = await createDocument({
        data: {
          organizationId: organization1.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      await expect(
        useCase.execute({
          documentId: document.id,
          organizationId: organization2.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });
  });
});
