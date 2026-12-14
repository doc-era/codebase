import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { createAuditLog } from '../../../../tests/factories/audit-log.factory';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { AuditAction } from '../../../database/enums/audit-action.enum';
import SecurityAlert from '../../../database/models/security-alert.model';
import { SecurityAlertService } from './security-alert.service';

describe('SecurityAlertService descriptions', () => {
  let module: TestingModule;
  let service: SecurityAlertService;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [SecurityAlertService],
    }).compile();
    service = module.get(SecurityAlertService);
  });

  afterAll(async () => {
    await module.close();
  });

  const alertsOf = (organizationId: string) =>
    SecurityAlert.findAll({ where: { organizationId } });

  it('stores the catalog key and params next to the Portuguese fallback text', async () => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });

    await service.checkPrivilegeEscalation(
      organization.id,
      null,
      null,
      randomUUID(),
    );

    const [alert] = await alertsOf(organization.id);
    expect(alert).toMatchObject({
      alertType: 'privilege_escalation',
      description: 'As permissões de um membro foram alteradas',
      descriptionKey: 'audit.alerts.privilegeEscalation',
    });
    expect(alert.descriptionParams ?? {}).toEqual({});
  });

  it('keeps the numbers as params for repeated denials', async () => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    const user = await createUser({
      data: { email: generateUniqueEmail('user') },
    });
    const userId = user.id;
    for (let i = 0; i < 5; i++) {
      await createAuditLog({
        data: {
          organizationId: organization.id,
          userId,
          action: AuditAction.ACCESS_DENIED,
        },
      });
    }

    await service.checkFailedAttempts(organization.id, userId, null);

    const [alert] = await alertsOf(organization.id);
    expect(alert).toMatchObject({
      alertType: 'failed_attempts',
      description: '5 acessos negados em 10 minutos',
      descriptionKey: 'audit.alerts.failedAttempts',
      descriptionParams: { count: 5, minutes: 10 },
    });
  });
});
