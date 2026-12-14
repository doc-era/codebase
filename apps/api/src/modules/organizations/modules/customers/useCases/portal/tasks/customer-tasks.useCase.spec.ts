import { randomUUID } from 'crypto';
import { TestingModule } from '@nestjs/testing';
import { createCustomerTask } from '../../../../../../../../tests/factories/customerTask.factory';
import { linkNewDocument } from '../../../../../../../../tests/helpers/portal';
import { createCustomer } from '../../../../../../../../tests/factories/customer.factory';
import CustomerAccount from '../../../../../../../database/models/customer-account.model';
import CustomerTask, {
  CustomerTaskStatus,
} from '../../../../../../../database/models/customer-task.model';
import CustomerDocument from '../../../../../../../database/models/customer-document.model';
import AuditLog from '../../../../../../../database/models/audit-log.model';
import { UpdateCustomerTaskUseCase } from './update-customer-task.useCase';
import { CancelCustomerTaskUseCase } from './cancel-customer-task.useCase';
import { ListCustomerTasksUseCase } from './list-customer-tasks.useCase';
import {
  buildTasksModule,
  setupTasksOrg,
  taskParams,
} from './tasks-test-setup';

describe('customer tasks: update, cancel, list', () => {
  let module: TestingModule;
  let update: UpdateCustomerTaskUseCase;
  let cancel: CancelCustomerTaskUseCase;
  let list: ListCustomerTasksUseCase;

  beforeAll(async () => {
    module = await buildTasksModule();
    update = module.get(UpdateCustomerTaskUseCase);
    cancel = module.get(CancelCustomerTaskUseCase);
    list = module.get(ListCustomerTasksUseCase);
  });
  afterAll(async () => {
    await module.close();
  });

  const mk = (
    s: Awaited<ReturnType<typeof setupTasksOrg>>,
    data: Partial<CustomerTask> = {},
  ) =>
    createCustomerTask({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      createdByMemberId: s.member.id,
      data: data as any,
    });

  describe('update', () => {
    it('edits the fields of an open task and audits', async () => {
      const s = await setupTasksOrg();
      const task = await mk(s);
      const res = await update.execute(
        taskParams(s, {
          taskId: task.id,
          title: '  Novo título ',
          description: 'Nova descrição',
          dueDate: '2999-05-10',
          recurrence: 'yearly',
        }),
      );
      expect(res).toMatchObject({
        title: 'Novo título',
        description: 'Nova descrição',
        dueDate: '2999-05-10',
        recurrence: 'yearly',
      });
      const log = await AuditLog.findOne({
        where: { organizationId: s.organization.id, resourceId: s.customer.id },
      });
      expect(log?.metadata).toMatchObject({
        details: { task: 'updated', taskId: task.id, title: 'Novo título' },
      });
    });

    it('keeps untouched fields and lets an overdue task keep its date', async () => {
      const s = await setupTasksOrg();
      const task = await mk(s, { dueDate: '2000-01-01', description: 'x' });
      const res = await update.execute(
        taskParams(s, {
          taskId: task.id,
          title: 'Só o título',
          dueDate: '2000-01-01',
        }),
      );
      expect(res).toMatchObject({
        title: 'Só o título',
        dueDate: '2000-01-01',
        description: 'x',
        overdue: true,
      });
    });

    it('rejects moving the due date to the past', async () => {
      const s = await setupTasksOrg();
      const task = await mk(s);
      await expect(
        update.execute(
          taskParams(s, { taskId: task.id, dueDate: '2000-01-01' }),
        ),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.customers.dueDatePast',
      });
    });

    it('attaches (sharing it) and clears a document', async () => {
      const s = await setupTasksOrg();
      const task = await mk(s);
      const doc = await linkNewDocument(s);
      const res = await update.execute(
        taskParams(s, { taskId: task.id, documentId: doc.document.id }),
      );
      expect(res.document?.id).toBe(doc.document.id);
      expect(
        (await CustomerDocument.findByPk(doc.link.id))?.visibleInPortal,
      ).toBe(true);

      const cleared = await update.execute(
        taskParams(s, { taskId: task.id, documentId: null }),
      );
      expect(cleared.document).toBeNull();
    });

    it("rejects a document that is not the client's", async () => {
      const s = await setupTasksOrg();
      const other = await setupTasksOrg();
      const task = await mk(s);
      const doc = await linkNewDocument(other);
      await expect(
        update.execute(
          taskParams(s, { taskId: task.id, documentId: doc.document.id }),
        ),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.customers.chooseClientDocument',
      });
    });

    it.each([CustomerTaskStatus.DONE, CustomerTaskStatus.CANCELLED])(
      '409s for a %s task',
      async (status) => {
        const s = await setupTasksOrg();
        const task = await mk(s, {
          status,
          ...(status === 'done'
            ? { completedAt: new Date(), completedByMemberId: s.member.id }
            : { cancelledAt: new Date() }),
        } as any);
        const err = await update
          .execute(taskParams(s, { taskId: task.id, title: 'x' }))
          .catch((e) => e);
        expect(err).toMatchObject({
          status: 409,
          code: 'errors.portal.tasks.notOpen',
        });
      },
    );

    it('404s for a task of another client or organization', async () => {
      const s = await setupTasksOrg();
      const otherClient = await createCustomer({
        data: {
          organizationId: s.organization.id,
          name: 'Outro',
          createdByMemberId: s.member.id,
        },
      });
      const t1 = await createCustomerTask({
        organizationId: s.organization.id,
        customerId: otherClient.id,
        createdByMemberId: s.member.id,
      });
      const other = await setupTasksOrg();
      const t2 = await createCustomerTask({
        organizationId: other.organization.id,
        customerId: other.customer.id,
        createdByMemberId: other.member.id,
      });
      for (const t of [t1, t2]) {
        await expect(
          update.execute(taskParams(s, { taskId: t.id, title: 'x' })),
        ).rejects.toMatchObject({
          status: 404,
          code: 'errors.portal.tasks.taskNotFound',
        });
        expect((await CustomerTask.findByPk(t.id))?.title).not.toBe('x');
      }
    });
  });

  describe('cancel', () => {
    it('cancels an open task, ends the series and audits', async () => {
      const s = await setupTasksOrg();
      const task = await mk(s, { recurrence: 'monthly' } as any);
      const res = await cancel.execute(taskParams(s, { taskId: task.id }));
      expect(res.status).toBe('cancelled');
      const row = await CustomerTask.findByPk(task.id);
      expect(row?.cancelledAt).toBeInstanceOf(Date);
      expect(row?.nextTaskId).toBeNull();
      expect(
        await CustomerTask.count({ where: { seriesId: task.seriesId } }),
      ).toBe(1);
      const log = await AuditLog.findOne({
        where: { organizationId: s.organization.id, resourceId: s.customer.id },
      });
      expect(log?.metadata).toMatchObject({
        details: { task: 'cancelled', taskId: task.id },
      });
    });

    it('cancelling an old task the reminder job rolled forward also cancels its open successors', async () => {
      const s = await setupTasksOrg();
      // As left by the job: old stays open, successors linked by nextTaskId.
      // Built tail first with the links in place and far-future dates, so no
      // unlinked overdue repeating task ever exists for a concurrently running
      // reminder job to roll.
      const seriesId = randomUUID();
      const last = await mk(s, {
        recurrence: 'monthly',
        dueDate: '2998-03-05',
        seriesId,
      } as any);
      const next = await mk(s, {
        recurrence: 'monthly',
        dueDate: '2998-02-05',
        seriesId,
        nextTaskId: last.id,
      } as any);
      const old = await mk(s, {
        id: seriesId,
        recurrence: 'monthly',
        dueDate: '2998-01-05',
        nextTaskId: next.id,
      } as any);

      await cancel.execute(taskParams(s, { taskId: old.id }));

      const series = await CustomerTask.findAll({
        where: { seriesId: old.seriesId },
      });
      expect(series).toHaveLength(3);
      for (const t of series) {
        expect(t.status).toBe('cancelled');
        expect(t.cancelledAt).toBeInstanceOf(Date);
      }
      const log = await AuditLog.findOne({
        where: { organizationId: s.organization.id, resourceId: s.customer.id },
      });
      expect(log?.metadata).toMatchObject({
        details: {
          task: 'cancelled',
          taskId: old.id,
          cancelledNextTaskIds: [next.id, last.id],
        },
      });
    });

    it('leaves a successor the client already completed, and cancels the open ones after it', async () => {
      const s = await setupTasksOrg();
      // Tail first, linked from creation, far-future dates (see above)
      const seriesId = randomUUID();
      const open = await mk(s, {
        recurrence: 'monthly',
        dueDate: '2998-03-05',
        seriesId,
      } as any);
      const done = await mk(s, {
        recurrence: 'monthly',
        dueDate: '2998-02-05',
        seriesId,
        nextTaskId: open.id,
        status: 'done',
        completedAt: new Date(),
        completedByMemberId: s.member.id,
      } as any);
      const old = await mk(s, {
        id: seriesId,
        recurrence: 'monthly',
        dueDate: '2998-01-05',
        nextTaskId: done.id,
      } as any);

      await cancel.execute(taskParams(s, { taskId: old.id }));

      expect((await CustomerTask.findByPk(old.id))?.status).toBe('cancelled');
      expect((await CustomerTask.findByPk(done.id))?.status).toBe('done');
      expect((await CustomerTask.findByPk(open.id))?.status).toBe('cancelled');
    });

    it('409s when cancelled twice and 404s for another client', async () => {
      const s = await setupTasksOrg();
      const task = await mk(s);
      await cancel.execute(taskParams(s, { taskId: task.id }));
      await expect(
        cancel.execute(taskParams(s, { taskId: task.id })),
      ).rejects.toMatchObject({
        status: 409,
        code: 'errors.portal.tasks.notOpen',
      });

      const other = await setupTasksOrg();
      const foreign = await createCustomerTask({
        organizationId: other.organization.id,
        customerId: other.customer.id,
        createdByMemberId: other.member.id,
      });
      await expect(
        cancel.execute(taskParams(s, { taskId: foreign.id })),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.portal.tasks.taskNotFound',
      });
      expect((await CustomerTask.findByPk(foreign.id))?.status).toBe('open');
    });
  });

  describe('list', () => {
    it('puts open first by due date, then closed newest first, and filters by status', async () => {
      const s = await setupTasksOrg();
      const later = await mk(s, { title: 'later', dueDate: '2999-03-01' });
      const sooner = await mk(s, { title: 'sooner', dueDate: '2999-01-01' });
      const overdue = await mk(s, { title: 'overdue', dueDate: '2000-01-01' });
      const doneOld = await mk(s, {
        title: 'doneOld',
        status: 'done',
        completedAt: new Date('2024-01-01T00:00:00Z'),
        completedByMemberId: s.member.id,
      } as any);
      const cancelledNew = await mk(s, {
        title: 'cancelledNew',
        status: 'cancelled',
        cancelledAt: new Date('2025-01-01T00:00:00Z'),
      } as any);
      const doneNew = await mk(s, {
        title: 'doneNew',
        status: 'done',
        completedAt: new Date('2026-01-01T00:00:00Z'),
        completedByMemberId: s.member.id,
      } as any);

      const all = await list.execute(taskParams(s));
      expect(all.map((t) => t.title)).toEqual([
        'overdue',
        'sooner',
        'later',
        'doneNew',
        'cancelledNew',
        'doneOld',
      ]);
      expect(all[0].overdue).toBe(true);
      expect(all[1].overdue).toBe(false);
      expect(all[3].overdue).toBe(false);
      expect(
        (
          await list.execute(taskParams(s, { status: CustomerTaskStatus.DONE }))
        ).map((t) => t.id),
      ).toEqual([doneNew.id, doneOld.id]);
      expect(
        (
          await list.execute(taskParams(s, { status: CustomerTaskStatus.OPEN }))
        ).map((t) => t.id),
      ).toEqual([overdue.id, sooner.id, later.id]);
      expect(
        (
          await list.execute(
            taskParams(s, { status: CustomerTaskStatus.CANCELLED }),
          )
        ).map((t) => t.id),
      ).toEqual([cancelledNew.id]);
    });

    it('names who completed it and attaches the document', async () => {
      const s = await setupTasksOrg();
      const account = (await CustomerAccount.findOne({
        where: { customerId: s.customer.id },
      }))!;
      const doc = await linkNewDocument(s);
      await mk(s, {
        title: 'by member',
        status: 'done',
        completedAt: new Date('2026-01-02T00:00:00Z'),
        completedByMemberId: s.member.id,
        documentId: doc.document.id,
      } as any);
      await mk(s, {
        title: 'by client',
        status: 'done',
        completedAt: new Date('2026-01-01T00:00:00Z'),
        completedByCustomerAccountId: account.id,
      } as any);

      const [byMember, byClient] = await list.execute(taskParams(s));
      expect(byMember.completedBy).toEqual({
        type: 'member',
        name: `${s.user.firstName} ${s.user.lastName}`,
      });
      expect(byMember.document?.id).toBe(doc.document.id);
      expect(byClient.completedBy).toEqual({
        type: 'customer',
        name: `${s.customer.name} (portal)`,
      });
    });

    it('does not list tasks of other clients or organizations, and 404s for a foreign client', async () => {
      const s = await setupTasksOrg();
      const other = await setupTasksOrg();
      await createCustomerTask({
        organizationId: other.organization.id,
        customerId: other.customer.id,
        createdByMemberId: other.member.id,
      });
      expect(await list.execute(taskParams(s))).toEqual([]);
      await expect(
        list.execute({
          organizationId: s.organization.id,
          customerId: other.customer.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.customers.notFound',
      });
    });
  });
});
