import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../tests/utils/createTestModule';
import { setupPortalOrg } from '../../../tests/helpers/portal';
import { createUser } from '../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../tests/factories/organizationMember.factory';
import { createCustomerAccount } from '../../../tests/factories/customerAccount.factory';
import { createCustomerTask } from '../../../tests/factories/customerTask.factory';
import CustomerTask, { CustomerTaskStatus } from './customer-task.model';
import CustomerTaskReminderSent from './customer-task-reminder-sent.model';

/** Constraint name carried by a Sequelize/pg error. */
const constraintOf = (e: any): string | undefined =>
  e?.parent?.constraint ?? e?.original?.constraint ?? e?.constraint;

async function rejection(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    return e;
  }
  throw new Error('expected the write to be rejected');
}

describe('customer_tasks schema', () => {
  let module: TestingModule;

  beforeAll(async () => {
    module = await createTestModuleBuilder({ providers: [] }).compile();
  });
  afterAll(async () => {
    await module.close();
  });

  async function setup() {
    const s = await setupPortalOrg();
    const account = await createCustomerAccount({
      organizationId: s.organization.id,
      customerId: s.customer.id,
    });
    const base = {
      organizationId: s.organization.id,
      customerId: s.customer.id,
      createdByMemberId: s.member.id,
    };
    return { ...s, account, base };
  }

  it('creates an open task with defaults and a series of its own', async () => {
    const s = await setup();
    const task = await createCustomerTask(s.base);
    await task.reload();
    expect(task).toMatchObject({
      status: 'open',
      recurrence: 'none',
      dueDate: '2027-01-15',
      seriesId: task.id,
      nextTaskId: null,
    });
  });

  it('accepts a done task completed by a member or by a client account', async () => {
    const s = await setup();
    await createCustomerTask({
      ...s.base,
      data: {
        status: CustomerTaskStatus.DONE,
        completedAt: new Date(),
        completedByMemberId: s.member.id,
      },
    });
    await createCustomerTask({
      ...s.base,
      data: {
        status: CustomerTaskStatus.DONE,
        completedAt: new Date(),
        completedByCustomerAccountId: s.account.id,
      },
    });
  });

  it.each([
    ['nobody', { both: false }],
    ['both', { both: true }],
  ])(
    'rejects a done task completed by %s (completed_by_chk)',
    async (_n, o) => {
      const s = await setup();
      const err = await rejection(
        createCustomerTask({
          ...s.base,
          data: {
            status: CustomerTaskStatus.DONE,
            completedAt: new Date(),
            ...(o.both && {
              completedByMemberId: s.member.id,
              completedByCustomerAccountId: s.account.id,
            }),
          },
        }),
      );
      expect(constraintOf(err)).toBe('customer_tasks_completed_by_chk');
    },
  );

  it('rejects an unknown status and recurrence (CHECK names)', async () => {
    const s = await setup();
    // raw SQL: model validation would reject these before the DB does
    const sequelize = CustomerTask.sequelize!;
    const raw = (col: string, val: string) =>
      sequelize.query(
        `INSERT INTO customer_tasks (id, organization_id, customer_id, title, due_date, ${col}, series_id, created_by_member_id, created_at, updated_at)
         VALUES (uuid_generate_v4(), :org, :cust, 't', '2027-01-01', :val, uuid_generate_v4(), :member, now(), now())`,
        {
          replacements: {
            org: s.organization.id,
            cust: s.customer.id,
            member: s.member.id,
            val,
          },
        },
      );
    expect(constraintOf(await rejection(raw('status', 'late')))).toBe(
      'customer_tasks_status_chk',
    );
    expect(constraintOf(await rejection(raw('recurrence', 'weekly')))).toBe(
      'customer_tasks_recurrence_chk',
    );
  });

  it('refuses deleting a member who completed a task (FK RESTRICT)', async () => {
    const s = await setup();
    // a member that only completed the task (not the customer's creator)
    const user = await createUser({});
    const completer = await createOrganizationMember({
      data: { organizationId: s.organization.id, userId: user.id },
    });
    await createCustomerTask({
      ...s.base,
      data: {
        status: CustomerTaskStatus.DONE,
        completedAt: new Date(),
        completedByMemberId: completer.id,
      },
    });
    const err = await rejection(
      CustomerTask.sequelize!.query(
        'DELETE FROM organization_members WHERE id = :id',
        { replacements: { id: completer.id } },
      ),
    );
    expect(constraintOf(err)).toMatch(/completed_by_member_id_fkey/);
  });

  it('lets a task roll into only one next task (next_task_id unique)', async () => {
    const s = await setup();
    const next = await createCustomerTask(s.base);
    const a = await createCustomerTask({
      ...s.base,
      data: { nextTaskId: next.id },
    });
    const err = await rejection(
      createCustomerTask({ ...s.base, data: { nextTaskId: next.id } }),
    );
    expect(constraintOf(err)).toBe('customer_tasks_next_task_id_uniq');
    expect(a.nextTaskId).toBe(next.id);
  });

  it('keeps one reminder per task and kind (unique) and rejects unknown kinds (CHECK)', async () => {
    const s = await setup();
    const task = await createCustomerTask(s.base);
    await CustomerTaskReminderSent.create({
      customerTaskId: task.id,
      kind: 'days_3',
      sentAt: new Date(),
    } as any);
    await CustomerTaskReminderSent.create({
      customerTaskId: task.id,
      kind: 'days_1',
      sentAt: new Date(),
    } as any);
    const dup = await rejection(
      CustomerTaskReminderSent.create({
        customerTaskId: task.id,
        kind: 'days_3',
        sentAt: new Date(),
      } as any),
    );
    expect(constraintOf(dup)).toBe(
      'customer_task_reminders_sent_task_kind_uniq',
    );
    const bad = await rejection(
      CustomerTaskReminderSent.sequelize!.query(
        `INSERT INTO customer_task_reminders_sent (id, customer_task_id, kind, sent_at, created_at, updated_at)
         VALUES (uuid_generate_v4(), :id, 'days_7', now(), now(), now())`,
        { replacements: { id: task.id } },
      ),
    );
    expect(constraintOf(bad)).toBe('customer_task_reminders_sent_kind_chk');
  });

  it('deletes reminders with their task', async () => {
    const s = await setup();
    const task = await createCustomerTask(s.base);
    await CustomerTaskReminderSent.create({
      customerTaskId: task.id,
      kind: 'due_day',
      sentAt: new Date(),
    } as any);
    await task.destroy();
    expect(
      await CustomerTaskReminderSent.count({
        where: { customerTaskId: task.id },
      }),
    ).toBe(0);
  });
});
