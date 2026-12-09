import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { CancelApprovalWorkflowUseCase } from './cancel-approval-workflow.useCase';
import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createApprovalPolicy } from '../../../../../../../tests/factories/approval-policy.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createApprovalWorkflow } from '../../../../../../../tests/factories/approval-workflow.factory';
import { ApprovalWorkflowStatus } from '../../../../../../database/models/approval-workflow.model';
import { ApprovalWorkflowCompletedPublisher } from '../../events/approvalWorkflowCompleted.publisher';
import { randomUUID } from 'node:crypto';
import { Sequelize } from 'sequelize-typescript';
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import OutboxEvent from '../../../../../../database/models/outbox-event.model';

describe('CancelApprovalWorkflowUseCase', () => {
  let module: TestingModule;
  let useCase: CancelApprovalWorkflowUseCase;
  let workflowCompletedPublisher: ApprovalWorkflowCompletedPublisher;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CancelApprovalWorkflowUseCase,
        ApprovalWorkflowCompletedPublisher,
      ],
    }).compile();

    useCase = module.get<CancelApprovalWorkflowUseCase>(
      CancelApprovalWorkflowUseCase,
    );
    workflowCompletedPublisher = module.get(ApprovalWorkflowCompletedPublisher);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(async () => {
    jest
      .spyOn(workflowCompletedPublisher, 'execute')
      .mockResolvedValue(undefined);
  });

  describe('Success Cases', () => {
    it('should cancel workflow when initiated by the same member', async () => {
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

      const result = await useCase.execute({
        workflowId: workflow.id,
        organizationId: organization.id,
        memberId: member.id,
        hasWorkflowsManagePermission: false,
      });

      expect(result.id).toBe(workflow.id);
      expect(result.status).toBe(ApprovalWorkflowStatus.CANCELLED);

      expect(workflowCompletedPublisher.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          workflowId: workflow.id,
          documentId: document.id,
          status: 'cancelled',
          organizationId: organization.id,
        }),
        expect.anything(),
      );
    });

    it('should cancel workflow when member has workflows manage permission', async () => {
      const organization = await createOrganization();
      const user1 = await createUser();
      const user2 = await createUser();
      const member1 = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user1.id },
      });
      const member2 = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user2.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member1.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user1.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          uploadedBy: user1.id,
        },
      });

      const documentVersion = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user1.id,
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
          initiatedByMemberId: member1.id,
        },
      });

      // member2 has manage permission and can cancel workflow initiated by member1
      const result = await useCase.execute({
        workflowId: workflow.id,
        organizationId: organization.id,
        memberId: member2.id,
        hasWorkflowsManagePermission: true,
      });

      expect(result.id).toBe(workflow.id);
      expect(result.status).toBe(ApprovalWorkflowStatus.CANCELLED);

      expect(workflowCompletedPublisher.execute).toHaveBeenCalled();
    });

    it('should cancel workflow with PENDING status', async () => {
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
          status: ApprovalWorkflowStatus.PENDING,
          currentStepOrder: 1,
          initiatedByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        workflowId: workflow.id,
        organizationId: organization.id,
        memberId: member.id,
      });

      expect(result.id).toBe(workflow.id);
      expect(result.status).toBe(ApprovalWorkflowStatus.CANCELLED);
    });
  });

  describe('Failure Cases', () => {
    it('should throw NotFoundException if workflow does not exist', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      await expect(
        useCase.execute({
          workflowId: randomUUID(),
          organizationId: organization.id,
          memberId: member.id,
        }),
      ).rejects.toThrow(
        new NotFoundException('Workflow de aprovação não encontrado'),
      );
    });

    it('should throw BadRequestException if workflow is already completed', async () => {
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
          completedAt: new Date(),
        },
      });

      await expect(
        useCase.execute({
          workflowId: workflow.id,
          organizationId: organization.id,
          memberId: member.id,
        }),
      ).rejects.toThrow(
        new BadRequestException(
          'Apenas workflows pendentes ou em andamento podem ser cancelados',
        ),
      );
    });

    it('should throw BadRequestException if workflow is already rejected', async () => {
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
          status: ApprovalWorkflowStatus.REJECTED,
          currentStepOrder: 1,
          initiatedByMemberId: member.id,
          completedAt: new Date(),
        },
      });

      await expect(
        useCase.execute({
          workflowId: workflow.id,
          organizationId: organization.id,
          memberId: member.id,
        }),
      ).rejects.toThrow(
        new BadRequestException(
          'Apenas workflows pendentes ou em andamento podem ser cancelados',
        ),
      );
    });

    it('should throw BadRequestException if workflow is already cancelled', async () => {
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
          status: ApprovalWorkflowStatus.CANCELLED,
          currentStepOrder: 1,
          initiatedByMemberId: member.id,
          completedAt: new Date(),
        },
      });

      await expect(
        useCase.execute({
          workflowId: workflow.id,
          organizationId: organization.id,
          memberId: member.id,
        }),
      ).rejects.toThrow(
        new BadRequestException(
          'Apenas workflows pendentes ou em andamento podem ser cancelados',
        ),
      );
    });

    it('should throw ForbiddenException if member did not initiate and has no manage permission', async () => {
      const organization = await createOrganization();
      const user1 = await createUser();
      const user2 = await createUser();
      const member1 = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user1.id },
      });
      const member2 = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user2.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member1.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user1.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          uploadedBy: user1.id,
        },
      });

      const documentVersion = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user1.id,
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
          initiatedByMemberId: member1.id,
        },
      });

      // member2 tries to cancel workflow initiated by member1 without permission
      await expect(
        useCase.execute({
          workflowId: workflow.id,
          organizationId: organization.id,
          memberId: member2.id,
          hasWorkflowsManagePermission: false,
        }),
      ).rejects.toThrow(
        new ForbiddenException(
          'Você não tem permissão para cancelar este workflow',
        ),
      );
    });

    it('should throw NotFoundException when the workflow belongs to another organization', async () => {
      const { workflow } = await createInProgressWorkflow();

      const attackerOrg = await createOrganization();
      const attacker = await createUser();
      const attackerMember = await createOrganizationMember({
        data: { organizationId: attackerOrg.id, userId: attacker.id },
      });

      await expect(
        useCase.execute({
          workflowId: workflow.id,
          organizationId: attackerOrg.id,
          memberId: attackerMember.id,
          hasWorkflowsManagePermission: true,
        }),
      ).rejects.toThrow(
        new NotFoundException('Workflow de aprovação não encontrado'),
      );

      await workflow.reload();
      expect(workflow.status).toBe(ApprovalWorkflowStatus.IN_PROGRESS);
      expect(workflowCompletedPublisher.execute).not.toHaveBeenCalled();
    });
  });

  describe('Event publishing', () => {
    // At the broker boundary: the real publisher writes the outbox
    const publishedFor = (workflowId: string) =>
      (module.get(AmqpConnection).publish as jest.Mock).mock.calls.filter(
        ([, routingKey, message]) =>
          routingKey === 'approval.workflow.completed' &&
          message.workflowId === workflowId,
      );

    beforeEach(() => {
      (workflowCompletedPublisher.execute as jest.Mock).mockRestore();
    });

    it('should not publish the completed event if the transaction rolls back', async () => {
      const { workflow, organization, member } =
        await createInProgressWorkflow();
      const sequelize = module.get(Sequelize);

      await expect(
        sequelize.transaction(async (transaction) => {
          await useCase.execute(
            {
              workflowId: workflow.id,
              organizationId: organization.id,
              memberId: member.id,
            },
            transaction,
          );
          throw new Error('rollback');
        }),
      ).rejects.toThrow('rollback');

      expect(publishedFor(workflow.id)).toEqual([]);
      expect(
        await OutboxEvent.count({
          where: { 'payload.workflowId': workflow.id } as any,
        }),
      ).toBe(0);
      await workflow.reload();
      expect(workflow.status).toBe(ApprovalWorkflowStatus.IN_PROGRESS);
    });

    it('should publish the completed event after the transaction commits', async () => {
      const { workflow, organization, member } =
        await createInProgressWorkflow();
      const sequelize = module.get(Sequelize);

      await sequelize.transaction(async (transaction) => {
        await useCase.execute(
          {
            workflowId: workflow.id,
            organizationId: organization.id,
            memberId: member.id,
          },
          transaction,
        );
        expect(publishedFor(workflow.id)).toEqual([]);
      });

      expect(publishedFor(workflow.id)).toHaveLength(1);
    });
  });

  const createInProgressWorkflow = async () => {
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
      data: { organizationId: organization.id, uploadedBy: user.id },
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

    return { organization, member, workflow };
  };
});
