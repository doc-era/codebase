import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { ApprovalStepCompletedPublisher } from '../../events/approvalStepCompleted.publisher';
import { ApprovalWorkflowCompletedPublisher } from '../../events/approvalWorkflowCompleted.publisher';
import { ApproveStepUseCase } from './approve-step.useCase';
import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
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
import ApprovalAction, {
  ApprovalActionType,
} from '../../../../../../database/models/approval-action.model';
import { randomUUID } from 'node:crypto';

describe('ApproveStepUseCase', () => {
  let module: TestingModule;
  let useCase: ApproveStepUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        ApproveStepUseCase,
        ApprovalStepCompletedPublisher,
        ApprovalWorkflowCompletedPublisher,
      ],
    }).compile();

    useCase = module.get<ApproveStepUseCase>(ApproveStepUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should successfully approve a step', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Approver' },
      });

      // Assign role to member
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

      // Create workflow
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

      // Create workflow step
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
        workflowId: workflow.id,
        stepId: workflowStep.id,
        memberId: member.id,
        organizationId: organization.id,
        comment: 'Approved',
      });

      expect(result.id).toBeDefined();
      expect(result.action).toBe('approved');
      expect(result.step.id).toBe(workflowStep.id);
      expect(result.step.status).toBe(ApprovalWorkflowStepStatus.APPROVED);

      // Verify action was created
      const action = await ApprovalAction.findByPk(result.id);
      expect(action).toBeDefined();
      expect(action?.action).toBe('approved');
      expect(action?.comment).toBe('Approved');

      // Verify step was updated
      await workflowStep.reload();
      expect(workflowStep.status).toBe(ApprovalWorkflowStepStatus.APPROVED);
      expect(workflowStep.completedAt).toBeDefined();
    });

    it('should complete workflow when it is the last step', async () => {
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
          stepName: 'Final Step',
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
          stepName: 'Final Step',
          approverRoleIds: [role.id],
          status: ApprovalWorkflowStepStatus.PENDING,
          isRequired: true,
          slaHours: null,
          dueAt: null,
        },
      });

      const result = await useCase.execute({
        workflowId: workflow.id,
        stepId: workflowStep.id,
        memberId: member.id,
        organizationId: organization.id,
      });

      expect(result.workflow.status).toBe(ApprovalWorkflowStatus.APPROVED);

      // Verify workflow was completed
      await workflow.reload();
      expect(workflow.status).toBe(ApprovalWorkflowStatus.APPROVED);
      expect(workflow.completedAt).toBeDefined();
    });
  });

  describe('Failure Cases', () => {
    it('should throw NotFoundException if workflow is not found', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      await expect(
        useCase.execute({
          workflowId: randomUUID(),
          stepId: randomUUID(),
          memberId: member.id,
          organizationId: organization.id,
        }),
      ).rejects.toThrow(
        new NotFoundException('Workflow de aprovação não encontrado'),
      );
    });

    it('should throw BadRequestException if workflow is not in progress', async () => {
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
        },
      });

      await expect(
        useCase.execute({
          workflowId: workflow.id,
          stepId: randomUUID(),
          memberId: member.id,
          organizationId: organization.id,
        }),
      ).rejects.toThrow(
        new BadRequestException(
          'O workflow não está em andamento e não pode ser aprovado',
        ),
      );
    });

    it('should throw NotFoundException if step is not found', async () => {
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

      await expect(
        useCase.execute({
          workflowId: workflow.id,
          stepId: randomUUID(),
          memberId: member.id,
          organizationId: organization.id,
        }),
      ).rejects.toThrow(
        new NotFoundException('Etapa de aprovação não encontrada'),
      );
    });

    it('should throw BadRequestException if step is already processed', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Approver' },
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
          status: ApprovalWorkflowStepStatus.APPROVED,
          isRequired: true,
          slaHours: null,
          dueAt: null,
        },
      });

      await expect(
        useCase.execute({
          workflowId: workflow.id,
          stepId: workflowStep.id,
          memberId: member.id,
          organizationId: organization.id,
        }),
      ).rejects.toThrow(
        new BadRequestException('Esta etapa já foi processada'),
      );
    });

    it('should throw NotFoundException if member is not found', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Approver' },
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

      await expect(
        useCase.execute({
          workflowId: workflow.id,
          stepId: workflowStep.id,
          memberId: randomUUID(),
          organizationId: organization.id,
        }),
      ).rejects.toThrow(
        new NotFoundException('Membro da organização não encontrado'),
      );
    });

    it('should throw ForbiddenException if member does not have required role', async () => {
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

      // Member has role2, but step requires role1
      await createOrganizationMemberRole({
        data: {
          organizationMemberId: member.id,
          organizationRoleId: role2.id,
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
          approverRoleIds: [role1.id],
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
          approverRoleIds: [role1.id],
          status: ApprovalWorkflowStepStatus.PENDING,
          isRequired: true,
          slaHours: null,
          dueAt: null,
        },
      });

      await expect(
        useCase.execute({
          workflowId: workflow.id,
          stepId: workflowStep.id,
          memberId: member.id,
          organizationId: organization.id,
        }),
      ).rejects.toThrow(
        new ForbiddenException(
          'Você não tem permissão para aprovar esta etapa',
        ),
      );
    });

    it('should throw BadRequestException if member already took action', async () => {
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

      // Create existing action
      await createApprovalAction({
        data: {
          approvalWorkflowStepId: workflowStep.id,
          approverMemberId: member.id,
          action: ApprovalActionType.APPROVED,
          actionAt: new Date(),
        },
      });

      await expect(
        useCase.execute({
          workflowId: workflow.id,
          stepId: workflowStep.id,
          memberId: member.id,
          organizationId: organization.id,
        }),
      ).rejects.toThrow(
        new BadRequestException('Você já registrou uma ação nesta etapa'),
      );
    });
  });

  describe('Organization scoping', () => {
    it('should throw NotFoundException when the workflow belongs to another organization', async () => {
      // Workflow in organization A, approvable by A's role
      const orgA = await createOrganization();
      const userA = await createUser();
      const memberA = await createOrganizationMember({
        data: { organizationId: orgA.id, userId: userA.id },
      });
      const roleA = await createOrganizationRole({
        data: { organizationId: orgA.id, name: 'Approver' },
      });
      const policy = await createApprovalPolicy({
        data: {
          organizationId: orgA.id,
          name: 'Test Policy',
          createdByMemberId: memberA.id,
        },
      });
      const policyStep = await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [roleA.id],
        },
      });
      const document = await createDocument({
        data: { organizationId: orgA.id, createdByUserId: userA.id },
      });
      const storageFile = await createStorageFile({
        data: { organizationId: orgA.id, uploadedBy: userA.id },
      });
      const documentVersion = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: userA.id,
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
          initiatedByMemberId: memberA.id,
        },
      });
      const workflowStep = await createApprovalWorkflowStep({
        data: {
          approvalWorkflowId: workflow.id,
          approvalPolicyStepId: policyStep.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [roleA.id],
          status: ApprovalWorkflowStepStatus.PENDING,
          isRequired: true,
          slaHours: null,
          dueAt: null,
        },
      });

      // Member of organization B acting through B's route
      const orgB = await createOrganization();
      const userB = await createUser();
      const memberB = await createOrganizationMember({
        data: { organizationId: orgB.id, userId: userB.id },
      });

      await expect(
        useCase.execute({
          workflowId: workflow.id,
          stepId: workflowStep.id,
          memberId: memberB.id,
          organizationId: orgB.id,
          comment: 'cross-org',
        }),
      ).rejects.toThrow(
        new NotFoundException('Workflow de aprovação não encontrado'),
      );

      await workflowStep.reload();
      expect(workflowStep.status).toBe(ApprovalWorkflowStepStatus.PENDING);
      expect(
        await ApprovalAction.count({
          where: { approvalWorkflowStepId: workflowStep.id },
        }),
      ).toBe(0);
    });
  });
});
