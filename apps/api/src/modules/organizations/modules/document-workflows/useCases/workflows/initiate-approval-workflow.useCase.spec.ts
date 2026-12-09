import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { InitiateApprovalWorkflowUseCase } from './initiate-approval-workflow.useCase';
import { ApprovalWorkflowCreatedPublisher } from '../../events/approvalWorkflowCreated.publisher';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createApprovalPolicy } from '../../../../../../../tests/factories/approval-policy.factory';
import { createApprovalPolicyStep } from '../../../../../../../tests/factories/approval-policy-step.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';
import { createApprovalWorkflow } from '../../../../../../../tests/factories/approval-workflow.factory';
import { ApprovalWorkflowStatus } from '../../../../../../database/models/approval-workflow.model';
import { ApprovalWorkflowStepStatus } from '../../../../../../database/models/approval-workflow-step.model';

describe('InitiateApprovalWorkflowUseCase', () => {
  let module: TestingModule;
  let useCase: InitiateApprovalWorkflowUseCase;
  let mockPublisher: jest.Mocked<ApprovalWorkflowCreatedPublisher>;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        InitiateApprovalWorkflowUseCase,
        ApprovalWorkflowCreatedPublisher,
      ],
    })
      .overrideProvider(ApprovalWorkflowCreatedPublisher)
      .useValue({
        execute: jest.fn().mockResolvedValue(undefined),
      })
      .compile();

    useCase = module.get<InitiateApprovalWorkflowUseCase>(
      InitiateApprovalWorkflowUseCase,
    );
    mockPublisher = module.get(ApprovalWorkflowCreatedPublisher);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('execute', () => {
    it('should successfully initiate an approval workflow', async () => {
      // Arrange
      const org = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: {
          organizationId: org.id,
          userId: user.id,
        },
      });
      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });
      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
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
      const role1 = await createOrganizationRole({
        data: {
          organizationId: org.id,
          name: 'Approver Role 1',
        },
      });
      const role2 = await createOrganizationRole({
        data: {
          organizationId: org.id,
          name: 'Approver Role 2',
        },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: org.id,
          name: 'Test Policy',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role1.id],
          isRequired: true,
          slaHours: 24,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 2,
          stepName: 'Step 2',
          approverRoleIds: [role2.id],
          isRequired: true,
          slaHours: 48,
        },
      });

      // Act
      const result = await useCase.execute({
        documentId: document.id,
        documentVersionId: documentVersion.id,
        policyId: policy.id,
        organizationId: org.id,
        userId: user.id,
      });

      // Assert
      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.documentId).toBe(document.id);
      expect(result.documentVersionId).toBe(documentVersion.id);
      expect(result.approvalPolicyId).toBe(policy.id);
      expect(result.status).toBe(ApprovalWorkflowStatus.IN_PROGRESS);
      expect(result.currentStepOrder).toBe(1);
      expect(result.steps).toHaveLength(2);

      // Check step 1
      expect(result.steps[0].stepOrder).toBe(1);
      expect(result.steps[0].stepName).toBe('Step 1');
      expect(result.steps[0].status).toBe(ApprovalWorkflowStepStatus.PENDING);
      expect(result.steps[0].dueAt).toBeDefined();

      // Check step 2
      expect(result.steps[1].stepOrder).toBe(2);
      expect(result.steps[1].stepName).toBe('Step 2');
      expect(result.steps[1].status).toBe(ApprovalWorkflowStepStatus.PENDING);
      expect(result.steps[1].dueAt).toBeDefined();

      // Verify event was published
      expect(mockPublisher.execute).toHaveBeenCalledWith(
        {
          workflowId: result.id,
          documentId: document.id,
          policyId: policy.id,
          organizationId: org.id,
        },
        expect.anything(),
      );
    });

    it('should throw NotFoundException when member is not found', async () => {
      // Arrange
      const org = await createOrganization();
      const user = await createUser();
      const policyCreator = await createOrganizationMember({
        data: {
          organizationId: org.id,
          userId: user.id,
        },
      });
      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });
      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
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
      const policy = await createApprovalPolicy({
        data: {
          organizationId: org.id,
          name: 'Test Policy',
          isActive: true,
          createdByMemberId: policyCreator.id,
        },
      });

      // Act & Assert
      const nonExistentUserId = '00000000-0000-0000-0000-000000000000';
      await expect(
        useCase.execute({
          documentId: document.id,
          documentVersionId: documentVersion.id,
          policyId: policy.id,
          organizationId: org.id,
          userId: nonExistentUserId,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        useCase.execute({
          documentId: document.id,
          documentVersionId: documentVersion.id,
          policyId: policy.id,
          organizationId: org.id,
          userId: nonExistentUserId,
        }),
      ).rejects.toThrow('Membro da organização não encontrado');
    });

    it('should throw NotFoundException when document is not found', async () => {
      // Arrange
      const org = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: {
          organizationId: org.id,
          userId: user.id,
        },
      });
      const policy = await createApprovalPolicy({
        data: {
          organizationId: org.id,
          name: 'Test Policy',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      // Act & Assert
      const nonExistentDocId = '00000000-0000-0000-0000-000000000000';
      const nonExistentVersionId = '00000000-0000-0000-0000-000000000001';
      await expect(
        useCase.execute({
          documentId: nonExistentDocId,
          documentVersionId: nonExistentVersionId,
          policyId: policy.id,
          organizationId: org.id,
          userId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        useCase.execute({
          documentId: nonExistentDocId,
          documentVersionId: nonExistentVersionId,
          policyId: policy.id,
          organizationId: org.id,
          userId: user.id,
        }),
      ).rejects.toThrow('Documento não encontrado');
    });

    it('should throw BadRequestException when document already has an active workflow', async () => {
      // Arrange
      const org = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: {
          organizationId: org.id,
          userId: user.id,
        },
      });
      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });
      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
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
      const policy = await createApprovalPolicy({
        data: {
          organizationId: org.id,
          name: 'Test Policy',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [],
          isRequired: true,
        },
      });

      // Create an existing active workflow
      await createApprovalWorkflow({
        data: {
          documentId: document.id,
          documentVersionId: documentVersion.id,
          approvalPolicyId: policy.id,
          status: ApprovalWorkflowStatus.IN_PROGRESS,
          currentStepOrder: 1,
          initiatedByMemberId: member.id,
        },
      });

      // Act & Assert
      await expect(
        useCase.execute({
          documentId: document.id,
          documentVersionId: documentVersion.id,
          policyId: policy.id,
          organizationId: org.id,
          userId: user.id,
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        useCase.execute({
          documentId: document.id,
          documentVersionId: documentVersion.id,
          policyId: policy.id,
          organizationId: org.id,
          userId: user.id,
        }),
      ).rejects.toThrow(
        'Esta versão do documento já possui um workflow de aprovação ativo',
      );
    });

    it('should allow creating workflow when previous workflow is completed', async () => {
      // Arrange
      const org = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: {
          organizationId: org.id,
          userId: user.id,
        },
      });
      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });
      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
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
      const documentVersion2 = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
          versionNumber: 2,
        },
      });
      const role = await createOrganizationRole({
        data: {
          organizationId: org.id,
          name: 'Approver Role',
        },
      });
      const policy = await createApprovalPolicy({
        data: {
          organizationId: org.id,
          name: 'Test Policy',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role.id],
          isRequired: true,
        },
      });

      // Create a completed workflow for version 1
      await createApprovalWorkflow({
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

      // Act
      const result = await useCase.execute({
        documentId: document.id,
        documentVersionId: documentVersion2.id,
        policyId: policy.id,
        organizationId: org.id,
        userId: user.id,
      });

      // Assert
      expect(result).toBeDefined();
      expect(result.status).toBe(ApprovalWorkflowStatus.IN_PROGRESS);
    });

    it('should throw NotFoundException when policy is not found', async () => {
      // Arrange
      const org = await createOrganization();
      const user = await createUser();
      await createOrganizationMember({
        data: {
          organizationId: org.id,
          userId: user.id,
        },
      });
      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });
      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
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

      // Act & Assert
      const nonExistentPolicyId = '00000000-0000-0000-0000-000000000000';
      await expect(
        useCase.execute({
          documentId: document.id,
          documentVersionId: documentVersion.id,
          policyId: nonExistentPolicyId,
          organizationId: org.id,
          userId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        useCase.execute({
          documentId: document.id,
          documentVersionId: documentVersion.id,
          policyId: nonExistentPolicyId,
          organizationId: org.id,
          userId: user.id,
        }),
      ).rejects.toThrow('Política de aprovação não encontrada ou inativa');
    });

    it('should throw NotFoundException when policy is inactive', async () => {
      // Arrange
      const org = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: {
          organizationId: org.id,
          userId: user.id,
        },
      });
      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });
      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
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
      const policy = await createApprovalPolicy({
        data: {
          organizationId: org.id,
          name: 'Test Policy',
          isActive: false,
          createdByMemberId: member.id,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [],
          isRequired: true,
        },
      });

      // Act & Assert
      await expect(
        useCase.execute({
          documentId: document.id,
          documentVersionId: documentVersion.id,
          policyId: policy.id,
          organizationId: org.id,
          userId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        useCase.execute({
          documentId: document.id,
          documentVersionId: documentVersion.id,
          policyId: policy.id,
          organizationId: org.id,
          userId: user.id,
        }),
      ).rejects.toThrow('Política de aprovação não encontrada ou inativa');
    });

    it('should throw BadRequestException when policy has no steps', async () => {
      // Arrange
      const org = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: {
          organizationId: org.id,
          userId: user.id,
        },
      });
      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });
      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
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
      const policy = await createApprovalPolicy({
        data: {
          organizationId: org.id,
          name: 'Test Policy',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      // Act & Assert
      await expect(
        useCase.execute({
          documentId: document.id,
          documentVersionId: documentVersion.id,
          policyId: policy.id,
          organizationId: org.id,
          userId: user.id,
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        useCase.execute({
          documentId: document.id,
          documentVersionId: documentVersion.id,
          policyId: policy.id,
          organizationId: org.id,
          userId: user.id,
        }),
      ).rejects.toThrow(
        'A política de aprovação não possui etapas configuradas',
      );
    });

    it('should correctly calculate dueAt based on SLA hours', async () => {
      // Arrange
      const org = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: {
          organizationId: org.id,
          userId: user.id,
        },
      });
      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });
      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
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
      const role = await createOrganizationRole({
        data: {
          organizationId: org.id,
          name: 'Approver Role',
        },
      });
      const policy = await createApprovalPolicy({
        data: {
          organizationId: org.id,
          name: 'Test Policy',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      const slaHours = 72;
      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role.id],
          isRequired: true,
          slaHours,
        },
      });

      const beforeExecution = new Date();

      // Act
      const result = await useCase.execute({
        documentId: document.id,
        documentVersionId: documentVersion.id,
        policyId: policy.id,
        organizationId: org.id,
        userId: user.id,
      });

      const afterExecution = new Date();

      // Assert
      expect(result.steps[0].dueAt).toBeDefined();
      const dueAt = new Date(result.steps[0].dueAt!);

      // Expected due date should be approximately SLA hours from now
      const expectedMinDueAt = new Date(beforeExecution);
      expectedMinDueAt.setHours(expectedMinDueAt.getHours() + slaHours);

      const expectedMaxDueAt = new Date(afterExecution);
      expectedMaxDueAt.setHours(expectedMaxDueAt.getHours() + slaHours);

      expect(dueAt.getTime()).toBeGreaterThanOrEqual(
        expectedMinDueAt.getTime(),
      );
      expect(dueAt.getTime()).toBeLessThanOrEqual(expectedMaxDueAt.getTime());
    });

    it('should set dueAt to null when step has no SLA', async () => {
      // Arrange
      const org = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: {
          organizationId: org.id,
          userId: user.id,
        },
      });
      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });
      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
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
      const role = await createOrganizationRole({
        data: {
          organizationId: org.id,
          name: 'Approver Role',
        },
      });
      const policy = await createApprovalPolicy({
        data: {
          organizationId: org.id,
          name: 'Test Policy',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role.id],
          isRequired: true,
          slaHours: null,
        },
      });

      // Act
      const result = await useCase.execute({
        documentId: document.id,
        documentVersionId: documentVersion.id,
        policyId: policy.id,
        organizationId: org.id,
        userId: user.id,
      });

      // Assert
      expect(result.steps[0].dueAt).toBeNull();
    });

    it('should correctly order steps even if created out of order', async () => {
      // Arrange
      const org = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: {
          organizationId: org.id,
          userId: user.id,
        },
      });
      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });
      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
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
      const role = await createOrganizationRole({
        data: {
          organizationId: org.id,
          name: 'Approver Role',
        },
      });
      const policy = await createApprovalPolicy({
        data: {
          organizationId: org.id,
          name: 'Test Policy',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      // Create steps in reverse order
      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 3,
          stepName: 'Step 3',
          approverRoleIds: [role.id],
          isRequired: true,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role.id],
          isRequired: true,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 2,
          stepName: 'Step 2',
          approverRoleIds: [role.id],
          isRequired: true,
        },
      });

      // Act
      const result = await useCase.execute({
        documentId: document.id,
        documentVersionId: documentVersion.id,
        policyId: policy.id,
        organizationId: org.id,
        userId: user.id,
      });

      // Assert
      expect(result.steps).toHaveLength(3);
      expect(result.steps[0].stepOrder).toBe(1);
      expect(result.steps[0].stepName).toBe('Step 1');
      expect(result.steps[1].stepOrder).toBe(2);
      expect(result.steps[1].stepName).toBe('Step 2');
      expect(result.steps[2].stepOrder).toBe(3);
      expect(result.steps[2].stepName).toBe('Step 3');
    });
  });
});
