import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../../../tests/mocks/email.mockModule';
import { createCustomerAccount } from '../../../../../../../../tests/factories/customerAccount.factory';
import { setupPortalOrg } from '../../../../../../../../tests/helpers/portal';
import { AuditService } from '../../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../../audit/services/security-alert.service';
import { GetCurrentMemberUseCase } from '../../get-current-member.useCase';
import { CheckDocumentAccessUseCase } from '../../../../documents/useCases/check-document-access.useCase';
import { ShareCustomerDocumentUseCase } from '../share-customer-document.useCase';
import { CreateCustomerTaskUseCase } from './create-customer-task.useCase';
import { ListCustomerTasksUseCase } from './list-customer-tasks.useCase';
import { UpdateCustomerTaskUseCase } from './update-customer-task.useCase';
import { CancelCustomerTaskUseCase } from './cancel-customer-task.useCase';
import { CompleteCustomerTaskUseCase } from './complete-customer-task.useCase';

export function buildTasksModule(): Promise<TestingModule> {
  return createTestModuleBuilder({
    imports: [MockEmailModule],
    providers: [
      CreateCustomerTaskUseCase,
      ListCustomerTasksUseCase,
      UpdateCustomerTaskUseCase,
      CancelCustomerTaskUseCase,
      CompleteCustomerTaskUseCase,
      ShareCustomerDocumentUseCase,
      GetCurrentMemberUseCase,
      CheckDocumentAccessUseCase,
      AuditService,
      SecurityAlertService,
    ],
  }).compile();
}

/** Org with the portal on and a client with an active portal account. */
export async function setupTasksOrg() {
  const s = await setupPortalOrg();
  await createCustomerAccount({
    organizationId: s.organization.id,
    customerId: s.customer.id,
  });
  return s;
}

export const taskParams = <T extends Record<string, unknown> = {}>(
  s: Awaited<ReturnType<typeof setupTasksOrg>>,
  extra: T = {} as T,
) => ({
  organizationId: s.organization.id,
  customerId: s.customer.id,
  userId: s.user.id,
  ...extra,
});
