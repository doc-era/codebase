import { TestingModule } from '@nestjs/testing';
import { createCustomerTask } from '../../../../../../../../tests/factories/customerTask.factory';
import CustomerTask, {
  CustomerTaskRecurrence,
  CustomerTaskStatus,
} from '../../../../../../../database/models/customer-task.model';
import AuditLog from '../../../../../../../database/models/audit-log.model';
import { CompleteCustomerTaskUseCase } from './complete-customer-task.useCase';
import { CancelCustomerTaskUseCase } from './cancel-customer-task.useCase';
import {
  createNextTaskIfRepeating,
  lockTaskOrFail,
} from './customer-task.shared';
import { Sequelize } from 'sequelize-typescript';
import {
  buildTasksModule,
  setupTasksOrg,
  taskParams,
} from './tasks-test-setup';

describe('CompleteCustomerTaskUseCase', () => {
  let secondPromise: Promise<unknown>;
  let module: TestingModule;
  let complete: CompleteCustomerTaskUseCase;
  let cancel: CancelCustomerTaskUseCase;

  beforeAll(async () => {
    module = await buildTasksModule();
    complete = module.get(CompleteCustomerTaskUseCase);
    cancel = module.get(CancelCustomerTaskUseCase);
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

  it('completes a one-off task as the member, without a next task', async () => {
    const s = await setupTasksOrg();
    const task = await mk(s);
    const res = await complete.execute(taskParams(s, { taskId: task.id }));
    expect(res).toMatchObject({
      status: 'done',
      nextTaskId: null,
      completedBy: {
        type: 'member',
        name: `${s.user.firstName} ${s.user.lastName}`,
      },
    });
    expect(res.completedAt).toBeInstanceOf(Date);
    const row = await CustomerTask.findByPk(task.id);
    expect(row?.completedByMemberId).toBe(s.member.id);
    expect(row?.completedByCustomerAccountId).toBeNull();
    expect(
      await CustomerTask.count({ where: { customerId: s.customer.id } }),
    ).toBe(1);
    const log = await AuditLog.findOne({
      where: { organizationId: s.organization.id, resourceId: s.customer.id },
    });
    expect(log?.metadata).toMatchObject({
      details: { task: 'completed', taskId: task.id },
    });
  });

  it('creates the next task of a repeating one, keeping series, document and text', async () => {
    const s = await setupTasksOrg();
    const task = await mk(s, {
      recurrence: 'monthly',
      dueDate: '2999-01-15',
      description: 'desc',
    } as any);
    const res = await complete.execute(taskParams(s, { taskId: task.id }));
    expect(res.nextTaskId).toBeTruthy();
    const next = await CustomerTask.findByPk(res.nextTaskId!);
    expect(next).toMatchObject({
      title: task.title,
      description: 'desc',
      dueDate: '2999-02-15',
      recurrence: 'monthly',
      status: 'open',
      seriesId: task.seriesId,
      nextTaskId: null,
      createdByMemberId: s.member.id,
    });
  });

  it('completing twice leaves exactly one next task', async () => {
    const s = await setupTasksOrg();
    const task = await mk(s, { recurrence: 'monthly' } as any);
    await complete.execute(taskParams(s, { taskId: task.id }));
    await expect(
      complete.execute(taskParams(s, { taskId: task.id })),
    ).rejects.toMatchObject({
      status: 409,
      code: 'errors.portal.tasks.notOpen',
    });
    expect(
      await CustomerTask.count({ where: { seriesId: task.seriesId } }),
    ).toBe(2);
  });

  it('a complete that arrives while the row is locked waits, then 409s: one next task', async () => {
    const s = await setupTasksOrg();
    const task = await mk(s, { recurrence: 'monthly' } as any);
    const sequelize = module.get(Sequelize);
    const settled = jest.fn();

    // Transaction A holds the task row (as a first complete would).
    await sequelize.transaction(async (t) => {
      const locked = await lockTaskOrFail(
        CustomerTask,
        { ...taskParams(s), taskId: task.id },
        t,
      );
      const second = complete
        .execute(taskParams(s, { taskId: task.id }))
        .finally(settled);
      second.catch(() => undefined);
      // Without the row lock the second complete would finish right here.
      await new Promise((r) => setTimeout(r, 400));
      expect(settled).not.toHaveBeenCalled();

      await locked.update(
        {
          status: CustomerTaskStatus.DONE,
          completedAt: new Date(),
          completedByMemberId: s.member.id,
        },
        { transaction: t },
      );
      await createNextTaskIfRepeating(locked, t);
      secondPromise = second;
    });
    await expect(secondPromise).rejects.toMatchObject({
      status: 409,
      code: 'errors.portal.tasks.notOpen',
    });
    expect(
      await CustomerTask.count({ where: { seriesId: task.seriesId } }),
    ).toBe(2);
  });

  it('createNextTaskIfRepeating with stale instances in two transactions makes one next task', async () => {
    const s = await setupTasksOrg();
    const task = await mk(s, { recurrence: 'monthly' } as any);
    const stale1 = (await CustomerTask.findByPk(task.id))!;
    const stale2 = (await CustomerTask.findByPk(task.id))!;
    const sequelize = module.get(Sequelize);

    const first = await sequelize.transaction((t) =>
      createNextTaskIfRepeating(stale1, t),
    );
    const second = await sequelize.transaction((t) =>
      createNextTaskIfRepeating(stale2, t),
    );
    expect(first).not.toBeNull();
    expect(second).toBeNull();
    expect(stale2.nextTaskId).toBe(first!.id);
    expect(
      await CustomerTask.count({ where: { seriesId: task.seriesId } }),
    ).toBe(2);
  });

  it('does not create a second next task when one already exists (job rolled it)', async () => {
    const s = await setupTasksOrg();
    const rolled = await mk(s, { dueDate: '2999-02-15' });
    const task = await mk(s, {
      recurrence: 'monthly',
      dueDate: '2999-01-15',
      nextTaskId: rolled.id,
    } as any);
    const res = await complete.execute(taskParams(s, { taskId: task.id }));
    expect(res.nextTaskId).toBe(rolled.id);
    expect(
      await CustomerTask.count({ where: { customerId: s.customer.id } }),
    ).toBe(2);
  });

  it('continues a series from its first task day (31/01 -> 28/02 -> 31/03)', async () => {
    const s = await setupTasksOrg();
    const first = await mk(s, {
      recurrence: CustomerTaskRecurrence.MONTHLY,
      dueDate: '2999-01-31',
    });
    const r1 = await complete.execute(taskParams(s, { taskId: first.id }));
    const second = (await CustomerTask.findByPk(r1.nextTaskId!))!;
    expect(second.dueDate).toBe('2999-02-28');
    const r2 = await complete.execute(taskParams(s, { taskId: second.id }));
    const third = (await CustomerTask.findByPk(r2.nextTaskId!))!;
    expect(third.dueDate).toBe('2999-03-31');
    expect(third.seriesId).toBe(first.id);
  });

  it('respects a member-edited day (anchor only when on the last day)', async () => {
    const s = await setupTasksOrg();
    const first = await mk(s, {
      recurrence: 'monthly',
      dueDate: '2999-01-31',
    } as any);
    const edited = await mk(s, {
      recurrence: 'monthly',
      dueDate: '2999-02-10',
      seriesId: first.id,
    } as any);
    const r = await complete.execute(taskParams(s, { taskId: edited.id }));
    expect((await CustomerTask.findByPk(r.nextTaskId!))?.dueDate).toBe(
      '2999-03-10',
    );
  });

  it("uses the task's own day when the first task of the series is gone", async () => {
    const s = await setupTasksOrg();
    const task = await mk(s, {
      recurrence: 'monthly',
      dueDate: '2999-02-28',
      seriesId: '00000000-0000-4000-8000-000000000001',
    } as any);
    const r = await complete.execute(taskParams(s, { taskId: task.id }));
    expect((await CustomerTask.findByPk(r.nextTaskId!))?.dueDate).toBe(
      '2999-03-28',
    );
  });

  it('409s for a cancelled task and creates nothing', async () => {
    const s = await setupTasksOrg();
    const task = await mk(s, { recurrence: 'monthly' } as any);
    await cancel.execute(taskParams(s, { taskId: task.id }));
    await expect(
      complete.execute(taskParams(s, { taskId: task.id })),
    ).rejects.toMatchObject({
      status: 409,
      code: 'errors.portal.tasks.notOpen',
    });
    expect(
      await CustomerTask.count({ where: { seriesId: task.seriesId } }),
    ).toBe(1);
  });

  it('404s for a task of another client or organization, changing nothing', async () => {
    const s = await setupTasksOrg();
    const other = await setupTasksOrg();
    const foreign = await createCustomerTask({
      organizationId: other.organization.id,
      customerId: other.customer.id,
      createdByMemberId: other.member.id,
      data: { recurrence: 'monthly' } as any,
    });
    await expect(
      complete.execute(taskParams(s, { taskId: foreign.id })),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.portal.tasks.taskNotFound',
    });
    expect((await CustomerTask.findByPk(foreign.id))?.status).toBe('open');
    expect(
      await CustomerTask.count({ where: { customerId: other.customer.id } }),
    ).toBe(1);
  });
});
