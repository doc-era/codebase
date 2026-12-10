import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createCustomer } from '../../../../tests/factories/customer.factory';
import { createCustomerTask } from '../../../../tests/factories/customerTask.factory';
import { linkNewDocument } from '../../../../tests/helpers/portal';
import { setupPortalRequest } from '../../../../tests/helpers/portal-requests';
import CustomerDocument from '../../../database/models/customer-document.model';
import Document from '../../../database/models/document.model';
import { CustomerTaskStatus } from '../../../database/models/customer-task.model';
import { ListPortalTasksUseCase } from './list-portal-tasks.useCase';

describe('ListPortalTasksUseCase', () => {
  let module: TestingModule;
  let useCase: ListPortalTasksUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListPortalTasksUseCase],
    }).compile();
    useCase = module.get(ListPortalTasksUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  const day = (offset: number) =>
    new Date(Date.now() + offset * 24 * 3600 * 1000);

  it("lists this client's tasks: open by due date, then done newest first (last 90 days); no cancelled", async () => {
    const s = await setupPortalRequest();
    const make = (title: string, data: Record<string, unknown>) =>
      createCustomerTask({
        organizationId: s.organization.id,
        customerId: s.customer.id,
        createdByMemberId: s.member.id,
        data: { title, ...data } as any,
      });
    const late = await make('Depois', { dueDate: '2999-03-01' });
    const soon = await make('Antes', { dueDate: '2999-01-01' });
    const overdue = await make('Atrasada', { dueDate: '2000-01-01' });
    const oldDone = await make('Concluída antes', {
      status: CustomerTaskStatus.DONE,
      completedByMemberId: s.member.id,
      completedAt: day(-10),
    });
    const newDone = await make('Concluída depois', {
      status: CustomerTaskStatus.DONE,
      completedByMemberId: s.member.id,
      completedAt: day(-1),
    });
    await make('Concluída há muito', {
      status: CustomerTaskStatus.DONE,
      completedByMemberId: s.member.id,
      completedAt: day(-91),
    });
    await make('Cancelada', { status: CustomerTaskStatus.CANCELLED });

    // another client of the same organization, and another organization
    const sibling = await createCustomer({
      data: {
        organizationId: s.organization.id,
        name: 'Outro',
        document: '11222333000181',
        createdByMemberId: s.member.id,
      },
    });
    await createCustomerTask({
      organizationId: s.organization.id,
      customerId: sibling.id,
      createdByMemberId: s.member.id,
    });
    const other = await setupPortalRequest();
    await createCustomerTask({
      organizationId: other.organization.id,
      customerId: other.customer.id,
      createdByMemberId: other.member.id,
    });

    const res = await useCase.execute({ session: s.session });

    expect(res.items.map((i) => i.id)).toEqual([
      overdue.id,
      soon.id,
      late.id,
      newDone.id,
      oldDone.id,
    ]);
    expect(res.items[0]).toEqual({
      id: overdue.id,
      title: 'Atrasada',
      description: null,
      dueDate: '2000-01-01',
      recurrence: 'none',
      status: 'open',
      overdue: true,
      document: null,
      completedAt: null,
    });
    expect(res.items[1].overdue).toBe(false);
    expect(res.items[3]).toMatchObject({
      status: 'done',
      overdue: false,
      completedAt: expect.any(Date),
    });
  });

  it("shows the document only while it is shared in this client's portal and live", async () => {
    const s = await setupPortalRequest();
    const task = async (documentId: string) =>
      createCustomerTask({
        organizationId: s.organization.id,
        customerId: s.customer.id,
        createdByMemberId: s.member.id,
        data: { documentId, title: documentId } as any,
      });
    const shared = await linkNewDocument(s);
    const hidden = await linkNewDocument(s);
    const trashed = await linkNewDocument(s);
    const version = (l: Awaited<ReturnType<typeof linkNewDocument>>) => ({
      visibleInPortal: true,
      portalVersionId: l.v1.id,
    });
    await shared.link.update(version(shared));
    await trashed.link.update(version(trashed));
    await Document.update({ deletedAt: new Date() } as any, {
      where: { id: trashed.document.id },
    });
    const t1 = await task(shared.document.id);
    const t2 = await task(hidden.document.id);
    const t3 = await task(trashed.document.id);

    const res = await useCase.execute({ session: s.session });
    const byId = new Map(res.items.map((i) => [i.id, i]));

    expect(byId.get(t1.id)!.document).toEqual({
      id: shared.document.id,
      name: shared.document.name,
    });
    expect(byId.get(t2.id)!.document).toBeNull();
    expect(byId.get(t3.id)!.document).toBeNull();
    expect(
      await CustomerDocument.count({ where: { customerId: s.customer.id } }),
    ).toBe(3);
  });

  it("never shows a document that is shared for another client (the task's document link is this client's only)", async () => {
    const s = await setupPortalRequest();
    const sibling = await createCustomer({
      data: {
        organizationId: s.organization.id,
        name: 'Outro',
        document: '11222333000181',
        createdByMemberId: s.member.id,
      },
    });
    const { document, v1 } = await linkNewDocument(s);
    // linked and shared for the sibling only
    await CustomerDocument.destroy({ where: { documentId: document.id } });
    await CustomerDocument.create({
      customerId: sibling.id,
      documentId: document.id,
      linkedByMemberId: s.member.id,
      visibleInPortal: true,
      portalVersionId: v1.id,
    } as any);
    const task = await createCustomerTask({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      createdByMemberId: s.member.id,
      data: { documentId: document.id } as any,
    });

    const res = await useCase.execute({ session: s.session });

    expect(res.items.find((i) => i.id === task.id)!.document).toBeNull();
  });
});
