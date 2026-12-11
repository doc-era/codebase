import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createCustomer } from '../../../../tests/factories/customer.factory';
import { createCustomerAccount } from '../../../../tests/factories/customerAccount.factory';
import { createCustomerTask } from '../../../../tests/factories/customerTask.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import {
  grantPermission,
  setupPortalRequest,
} from '../../../../tests/helpers/portal-requests';
import AuditLog from '../../../database/models/audit-log.model';
import CustomerTask, {
  CustomerTaskRecurrence,
  CustomerTaskStatus,
} from '../../../database/models/customer-task.model';
import User from '../../../database/models/user.model';
import Notification from '../../../database/models/notification.model';
import { NotificationType } from '../../../database/enums/notification-type.enum';
import { AuditService } from '../../audit/audit.service';
import { SecurityAlertService } from '../../audit/services/security-alert.service';
import { CreateNotificationUseCase } from '../../organizations/modules/notifications/useCases/create-notification.useCase';
import { CompletePortalTaskUseCase } from './complete-portal-task.useCase';
import { findPortalTaskOrFail } from './portal-task-access';

describe('CompletePortalTaskUseCase', () => {
  let module: TestingModule;
  let useCase: CompletePortalTaskUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CompletePortalTaskUseCase,
        CreateNotificationUseCase,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();
    useCase = module.get(CompletePortalTaskUseCase);
  });

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    await module.close();
  });

  type Setup = Awaited<ReturnType<typeof setupPortalRequest>>;
  const taskOf = (s: Setup, data: Record<string, unknown> = {}) =>
    createCustomerTask({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      createdByMemberId: s.member.id,
      data: data as any,
    });
  const tasksOf = (s: Setup) =>
    CustomerTask.findAll({ where: { organizationId: s.organization.id } });

  it('completes an open task as the portal account, with audit', async () => {
    const s = await setupPortalRequest();
    const task = await taskOf(s);

    const res = await useCase.execute({ session: s.session, taskId: task.id });

    expect(res).toEqual({ status: 'done' });
    const stored = await CustomerTask.findByPk(task.id);
    expect(stored).toMatchObject({
      status: CustomerTaskStatus.DONE,
      completedAt: expect.any(Date),
      completedByCustomerAccountId: s.account.id,
      completedByMemberId: null,
      nextTaskId: null,
    });
    expect(await tasksOf(s)).toHaveLength(1);

    const audit = await AuditLog.findOne({
      where: {
        organizationId: s.organization.id,
        customerAccountId: s.account.id,
      },
    });
    expect(audit).toMatchObject({
      resourceType: 'customer',
      resourceId: s.customer.id,
      userId: null,
      memberId: null,
    });
    expect(audit!.metadata.details).toMatchObject({
      task: 'completed',
      taskId: task.id,
    });
  });

  it('a repeating task gets exactly one next task, even when completed twice', async () => {
    const s = await setupPortalRequest();
    const task = await taskOf(s, {
      recurrence: CustomerTaskRecurrence.MONTHLY,
      dueDate: '2027-01-15',
    });

    await useCase.execute({ session: s.session, taskId: task.id });
    await expect(
      useCase.execute({ session: s.session, taskId: task.id }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'errors.portal.tasks.notOpen',
    });

    const all = await tasksOf(s);
    expect(all).toHaveLength(2);
    const next = all.find((t) => t.id !== task.id)!;
    expect(next).toMatchObject({
      status: CustomerTaskStatus.OPEN,
      dueDate: '2027-02-15',
      seriesId: task.seriesId,
    });
    expect((await CustomerTask.findByPk(task.id))!.nextTaskId).toBe(next.id);
  });

  it('concurrent completions make exactly one next task', async () => {
    const s = await setupPortalRequest();
    const task = await taskOf(s, { recurrence: CustomerTaskRecurrence.YEARLY });

    const results = await Promise.allSettled([
      useCase.execute({ session: s.session, taskId: task.id }),
      useCase.execute({ session: s.session, taskId: task.id }),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await tasksOf(s)).toHaveLength(2);
    expect(
      await Notification.count({
        where: { organizationId: s.organization.id },
      }),
    ).toBe(1);
  });

  it.each([CustomerTaskStatus.DONE, CustomerTaskStatus.CANCELLED])(
    'a %s task is refused (404 cancelled, 409 done) and nothing is created',
    async (status) => {
      const s = await setupPortalRequest();
      const task = await taskOf(s, {
        status,
        ...(status === CustomerTaskStatus.DONE && {
          completedByMemberId: s.member.id,
        }),
      });
      const attempt = useCase.execute({ session: s.session, taskId: task.id });
      if (status === CustomerTaskStatus.CANCELLED) {
        await expect(attempt).rejects.toMatchObject({
          status: 404,
          code: 'errors.portal.tasks.taskNotFound',
        });
      } else {
        await expect(attempt).rejects.toMatchObject({
          status: 409,
          code: 'errors.portal.tasks.notOpen',
        });
      }
      expect(await tasksOf(s)).toHaveLength(1);
    },
  );

  describe('isolation', () => {
    it("another client's task of the same organization: 404, nothing changes, no next task", async () => {
      const s = await setupPortalRequest();
      const sibling = await createCustomer({
        data: {
          organizationId: s.organization.id,
          name: 'Outro',
          document: '11222333000181',
          createdByMemberId: s.member.id,
        },
      });
      await createCustomerAccount({
        organizationId: s.organization.id,
        customerId: sibling.id,
      });
      const theirs = await createCustomerTask({
        organizationId: s.organization.id,
        customerId: sibling.id,
        createdByMemberId: s.member.id,
        data: { recurrence: CustomerTaskRecurrence.MONTHLY } as any,
      });

      await expect(
        useCase.execute({ session: s.session, taskId: theirs.id }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.portal.tasks.taskNotFound',
      });

      expect(await CustomerTask.findByPk(theirs.id)).toMatchObject({
        status: CustomerTaskStatus.OPEN,
        completedAt: null,
        completedByCustomerAccountId: null,
        nextTaskId: null,
      });
      expect(await tasksOf(s)).toHaveLength(1);
      expect(
        await Notification.count({
          where: { organizationId: s.organization.id },
        }),
      ).toBe(0);
      expect(
        await AuditLog.count({ where: { customerAccountId: s.account.id } }),
      ).toBe(0);
    });

    it("another organization's task: 404, nothing changes, no next task", async () => {
      const s = await setupPortalRequest();
      const other = await setupPortalRequest();
      const theirs = await createCustomerTask({
        organizationId: other.organization.id,
        customerId: other.customer.id,
        createdByMemberId: other.member.id,
        data: { recurrence: CustomerTaskRecurrence.MONTHLY } as any,
      });

      await expect(
        useCase.execute({ session: s.session, taskId: theirs.id }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.portal.tasks.taskNotFound',
      });
      // also when the session mixes the other organization with this client
      await expect(
        findPortalTaskOrFail(
          { ...s.session, organizationId: other.organization.id },
          theirs.id,
        ),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.portal.tasks.taskNotFound',
      });

      expect(await CustomerTask.findByPk(theirs.id)).toMatchObject({
        status: CustomerTaskStatus.OPEN,
        nextTaskId: null,
      });
      expect(await tasksOf(other)).toHaveLength(1);
      expect(
        await Notification.count({
          where: { organizationId: other.organization.id },
        }),
      ).toBe(0);
    });

    it('an unknown id is a 404', async () => {
      const s = await setupPortalRequest();
      await expect(
        useCase.execute({
          session: s.session,
          taskId: '3b241101-e2bb-4255-8caf-4136c566a962',
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.portal.tasks.taskNotFound',
      });
    });
  });

  describe('notification', () => {
    it('notifies, once, only the active members holding customers.portal_share', async () => {
      const s = await setupPortalRequest();
      const member = async (isActive = true) =>
        createOrganizationMember({
          data: {
            organizationId: s.organization.id,
            userId: (
              await createUser({ data: { email: generateUniqueEmail('m') } })
            ).id,
            isActive,
          },
        });
      const sharer = await member();
      await grantPermission(sharer, 'customers.portal_share');
      const inactive = await member(false);
      await grantPermission(inactive, 'customers.portal_share');
      const reader = await member();
      await grantPermission(reader, 'customers.read');
      const task = await taskOf(s, { title: 'Enviar extrato' });

      await useCase.execute({ session: s.session, taskId: task.id });

      const notifications = await Notification.findAll({
        where: { organizationId: s.organization.id },
      });
      expect(notifications.map((n) => n.targetMemberId).sort()).toEqual(
        [s.member.id, sharer.id].sort(),
      );
      expect(notifications[0]).toMatchObject({
        type: NotificationType.TASK_COMPLETED,
        title: 'Cliente Teste concluiu uma tarefa',
        description: 'Enviar extrato',
        messageKey: 'notifications.portal.taskCompleted',
        messageParams: {
          customerName: 'Cliente Teste',
          taskTitle: 'Enviar extrato',
        },
        metadata: { customerId: s.customer.id, taskId: task.id },
      });
      expect(notifications.map((n) => n.dedupKey).sort()).toEqual(
        [
          `task-completed:${task.id}:${s.member.id}`,
          `task-completed:${task.id}:${sharer.id}`,
        ].sort(),
      );
    });

    it('renders the stored text in the recipient language', async () => {
      const s = await setupPortalRequest();
      await User.update({ language: 'en' }, { where: { id: s.member.userId } });
      const task = await taskOf(s, { title: 'Enviar extrato' });

      await useCase.execute({ session: s.session, taskId: task.id });

      const n = await Notification.findOne({
        where: { organizationId: s.organization.id },
      });
      expect(n).toMatchObject({
        title: 'Cliente Teste completed a task',
        description: 'Enviar extrato',
        messageKey: 'notifications.portal.taskCompleted',
      });
    });

    it('a notification failure does not fail the completion', async () => {
      const s = await setupPortalRequest();
      const task = await taskOf(s);
      jest
        .spyOn(module.get(CreateNotificationUseCase), 'execute')
        .mockRejectedValue(new Error('boom'));

      await expect(
        useCase.execute({ session: s.session, taskId: task.id }),
      ).resolves.toEqual({ status: 'done' });
      expect((await CustomerTask.findByPk(task.id))!.status).toBe('done');
    });

    it('notifies nobody when the completion is refused', async () => {
      const s = await setupPortalRequest();
      const task = await taskOf(s, {
        status: CustomerTaskStatus.DONE,
        completedByMemberId: s.member.id,
      });
      await useCase
        .execute({ session: s.session, taskId: task.id })
        .catch(() => {});
      expect(
        await Notification.count({
          where: { organizationId: s.organization.id },
        }),
      ).toBe(0);
    });
  });
});
