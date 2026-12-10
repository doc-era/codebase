import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { createApprovalPolicy } from '../../../../../../tests/factories/approval-policy.factory';
import { createApprovalPolicyStep } from '../../../../../../tests/factories/approval-policy-step.factory';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';
import { createCustomerAccount } from '../../../../../../tests/factories/customerAccount.factory';
import { createDocumentType } from '../../../../../../tests/factories/documentType.factory';
import { createDocumentDocumentType } from '../../../../../../tests/factories/documentDocumentType.factory';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import ApprovalPolicy, {
  ApprovalPolicyTriggerType,
} from '../../../../../database/models/approval-policy.model';
import { ApprovalPolicyDocumentType } from '../../../../../database/models/approval-policy-document-type.model';
import ApprovalWorkflow, {
  ApprovalWorkflowStatus,
} from '../../../../../database/models/approval-workflow.model';
import { InitiateApprovalWorkflowUseCase } from '../useCases/workflows/initiate-approval-workflow.useCase';
import { ApprovalWorkflowCreatedPublisher } from './approvalWorkflowCreated.publisher';
import { DocumentVersionCreatedListener } from './documentVersionCreated.listener';

describe('DocumentVersionCreatedListener (auto approval on upload)', () => {
  let module: TestingModule;
  let listener: DocumentVersionCreatedListener;
  let amqp: AmqpConnection;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        DocumentVersionCreatedListener,
        InitiateApprovalWorkflowUseCase,
        ApprovalWorkflowCreatedPublisher,
      ],
    }).compile();
    listener = module.get(DocumentVersionCreatedListener);
    amqp = module.get(AmqpConnection);
  });

  afterAll(async () => {
    await module.close();
  });

  const setup = async () => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    const user = await createUser({ data: {} });
    const member = await createOrganizationMember({
      data: { organizationId: organization.id, userId: user.id },
    });
    const file = await createStorageFile({
      data: { organizationId: organization.id, uploadedBy: user.id },
    });
    const document = await createDocument({
      data: { organizationId: organization.id, createdByUserId: user.id },
    });
    const version = await createDocumentVersion({
      data: {
        documentId: document.id,
        storageFileId: file.id,
        uploadedByUserId: user.id,
      },
    });
    const event = {
      documentVersionId: version.id,
      storageFileId: file.id,
      organizationId: organization.id,
      mimeType: 'application/pdf',
    };
    return { organization, user, member, document, version, event };
  };

  const createPolicy = async (
    organizationId: string,
    memberId: string,
    {
      steps = 1,
      trigger = ApprovalPolicyTriggerType.AUTO_ON_UPLOAD,
      isActive = true,
      documentTypeIds = [] as string[],
    } = {},
  ) => {
    const policy = await createApprovalPolicy({
      data: {
        organizationId,
        createdByMemberId: memberId,
        triggerType: trigger,
        isActive,
      },
    });
    for (let i = 1; i <= steps; i++) {
      await createApprovalPolicyStep({
        data: { approvalPolicyId: policy.id, stepOrder: i },
      });
    }
    for (const documentTypeId of documentTypeIds) {
      await ApprovalPolicyDocumentType.create({
        approvalPolicyId: policy.id,
        documentTypeId,
      });
    }
    return policy;
  };

  const workflowsFor = (documentVersionId: string) =>
    ApprovalWorkflow.findAll({ where: { documentVersionId } });

  it('starts a workflow from an active auto-on-upload policy and publishes approval.workflow.created', async () => {
    const { organization, member, version, event } = await setup();
    const policy = await createPolicy(organization.id, member.id, {
      steps: 2,
    });

    await listener.execute(event);

    const workflows = await workflowsFor(version.id);
    expect(workflows).toHaveLength(1);
    expect(workflows[0]).toMatchObject({
      approvalPolicyId: policy.id,
      status: ApprovalWorkflowStatus.IN_PROGRESS,
      initiatedByMemberId: member.id,
    });
    expect(amqp.publish).toHaveBeenCalledWith(
      'docera.approvals',
      'approval.workflow.created',
      expect.objectContaining({ workflowId: workflows[0].id }),
      expect.anything(),
    );
  });

  it('does not start a workflow for a version a client uploaded through the portal', async () => {
    const { organization, member, document, event } = await setup();
    await createPolicy(organization.id, member.id);
    const customer = await createCustomer({
      data: { organizationId: organization.id, createdByMemberId: member.id },
    });
    const account = await createCustomerAccount({
      organizationId: organization.id,
      customerId: customer.id,
    });
    const portalVersion = await createDocumentVersion({
      data: {
        documentId: document.id,
        storageFileId: event.storageFileId,
        versionNumber: 2,
        uploadedByCustomerAccountId: account.id,
      },
    });

    await expect(
      listener.execute({ ...event, documentVersionId: portalVersion.id }),
    ).resolves.toBeUndefined();

    expect(await workflowsFor(portalVersion.id)).toEqual([]);
  });

  it('ignores manual and inactive policies', async () => {
    const { organization, member, version, event } = await setup();
    await createPolicy(organization.id, member.id, {
      trigger: ApprovalPolicyTriggerType.MANUAL,
    });
    await createPolicy(organization.id, member.id, { isActive: false });

    await listener.execute(event);

    expect(await workflowsFor(version.id)).toHaveLength(0);
  });

  it('applies a typed policy only to documents of that type', async () => {
    const { organization, user, member, document, version, event } =
      await setup();
    const contract = await createDocumentType({
      data: { organizationId: organization.id, name: 'Contrato' },
    });
    const invoice = await createDocumentType({
      data: { organizationId: organization.id, name: 'Nota fiscal' },
    });
    await createPolicy(organization.id, member.id, {
      documentTypeIds: [contract.id],
    });

    await listener.execute(event);
    expect(await workflowsFor(version.id)).toHaveLength(0);

    await createDocumentDocumentType({
      data: {
        documentId: document.id,
        documentTypeId: invoice.id,
        assignedByMemberId: member.id,
      },
    });
    await listener.execute(event);
    expect(await workflowsFor(version.id)).toHaveLength(0);

    await createDocumentDocumentType({
      data: {
        documentId: document.id,
        documentTypeId: contract.id,
        assignedByMemberId: member.id,
      },
    });
    await listener.execute(event);
    expect(await workflowsFor(version.id)).toHaveLength(1);
    expect(user).toBeDefined();
  });

  describe('several matching policies: deterministic choice', () => {
    const backdate = (policyId: string, iso: string) =>
      ApprovalPolicy.sequelize!.query(
        'UPDATE approval_policies SET created_at = :iso WHERE id = :policyId',
        { replacements: { iso, policyId } },
      );

    it('a policy for one of the document types wins over catch-all policies', async () => {
      const { organization, member, document, version, event } = await setup();
      const contract = await createDocumentType({
        data: { organizationId: organization.id, name: 'Contrato' },
      });
      await createDocumentDocumentType({
        data: {
          documentId: document.id,
          documentTypeId: contract.id,
          assignedByMemberId: member.id,
        },
      });
      await createPolicy(organization.id, member.id); // catch-all, older
      const typed = await createPolicy(organization.id, member.id, {
        documentTypeIds: [contract.id],
      });

      await listener.execute(event);

      const workflows = await workflowsFor(version.id);
      expect(workflows.map((w) => w.approvalPolicyId)).toEqual([typed.id]);
    });

    it('among equally specific policies, the oldest one wins', async () => {
      const { organization, member, version, event } = await setup();
      const first = await createPolicy(organization.id, member.id);
      const older = await createPolicy(organization.id, member.id);
      await backdate(first.id, '2026-02-01T00:00:00Z');
      await backdate(older.id, '2026-01-01T00:00:00Z');

      await listener.execute(event);

      const workflows = await workflowsFor(version.id);
      expect(workflows.map((w) => w.approvalPolicyId)).toEqual([older.id]);
    });
  });

  it("does not use another organization's policies", async () => {
    const { version, event } = await setup();
    const other = await setup();
    await createPolicy(other.organization.id, other.member.id);

    await listener.execute(event);

    expect(await workflowsFor(version.id)).toHaveLength(0);
  });

  it('redelivered message (at-least-once) is acked without a second workflow', async () => {
    const { organization, member, version, event } = await setup();
    await createPolicy(organization.id, member.id);

    await listener.execute(event);
    // Before: InitiateApprovalWorkflow threw "já possui um workflow" and the
    // message went through 3 retries into the DLQ.
    await expect(listener.execute(event)).resolves.toBeUndefined();

    expect(await workflowsFor(version.id)).toHaveLength(1);
  });

  it('skips a matching policy that has no steps instead of failing the message', async () => {
    const { organization, member, version, event } = await setup();
    await createPolicy(organization.id, member.id, { steps: 0 });

    await expect(listener.execute(event)).resolves.toBeUndefined();

    expect(await workflowsFor(version.id)).toHaveLength(0);
  });

  it('acks a message for a version or document that no longer exists', async () => {
    const { organization, member, document, event } = await setup();
    await createPolicy(organization.id, member.id);

    await expect(
      listener.execute({ ...event, documentVersionId: randomUUID() }),
    ).resolves.toBeUndefined();

    // Document moved to the trash before the message was consumed
    await document.update({ deletedAt: new Date() });
    await expect(listener.execute(event)).resolves.toBeUndefined();
    expect(await workflowsFor(event.documentVersionId)).toHaveLength(0);
  });
});
