import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { GetAuditLogDetailsUseCase } from './get-audit-log-details.useCase';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createAuditLog } from '../../../../tests/factories/audit-log.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';
import { AuditAction } from '../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../database/enums/audit-resource-type.enum';

describe('GetAuditLogDetailsUseCase', () => {
  let module: TestingModule;
  let getAuditLogDetailsUseCase: GetAuditLogDetailsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GetAuditLogDetailsUseCase],
    }).compile();

    getAuditLogDetailsUseCase = module.get<GetAuditLogDetailsUseCase>(
      GetAuditLogDetailsUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get audit log details by ID', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const log = await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          resourceId: randomUUID(),
          ipAddress: '192.168.1.1',
          userAgent: 'Mozilla/5.0',
        },
      });

      const result = await getAuditLogDetailsUseCase.execute({
        organizationId: organization.id,
        logId: log.id,
      });

      expect(result).toMatchObject({
        id: log.id,
        organizationId: organization.id,
        userId: user.id,
        memberId: member.id,
        action: AuditAction.VIEW,
        resourceType: 'document',
        resourceId: log.resourceId,
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0',
      });
    });

    it('should include member information if available', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'Jane',
          lastName: 'Smith',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const log = await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.EDIT,
          resourceType: AuditResourceType.DOCUMENT,
        },
      });

      const result = await getAuditLogDetailsUseCase.execute({
        organizationId: organization.id,
        logId: log.id,
      });

      expect(result.member.name).toBe('Jane Smith');
      // Same field the list returns; the web's actor label reads it.
      expect(result.memberName).toBe('Jane Smith');
      expect(result.member.email).toBe(user.email);
    });

    it('should include user information through member relation', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'Bob',
          lastName: 'Johnson',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const log = await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.FOLDER,
        },
      });

      const result = await getAuditLogDetailsUseCase.execute({
        organizationId: organization.id,
        logId: log.id,
      });

      expect(result.userId).toBe(user.id);
      expect(result.member.name).toBe('Bob Johnson');
    });

    it('should return geolocation data if available', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const geolocation = {
        country: 'Brazil',
        city: 'São Paulo',
        lat: -23.5505,
        lon: -46.6333,
      };

      const log = await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.DOWNLOAD,
          resourceType: AuditResourceType.DOCUMENT,
          geolocation,
        },
      });

      const result = await getAuditLogDetailsUseCase.execute({
        organizationId: organization.id,
        logId: log.id,
      });

      expect(result.geolocation).toEqual(geolocation);
    });

    it('should return metadata with before/after states', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const metadata = {
        before: { status: 'draft' },
        after: { status: 'published' },
        reason: 'Document approved',
      };

      const log = await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.EDIT,
          resourceType: AuditResourceType.DOCUMENT,
          metadata,
        },
      });

      const result = await getAuditLogDetailsUseCase.execute({
        organizationId: organization.id,
        logId: log.id,
      });

      expect(result.metadata).toEqual(metadata);
    });
  });

  describe('Failure Cases', () => {
    it('should answer 404 with a code for non-existent log ID', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await expect(
        getAuditLogDetailsUseCase.execute({
          organizationId: organization.id,
          logId: randomUUID(),
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.audit.logNotFound',
      });
    });

    it('should answer 404 with a code for log in different organization', async () => {
      const org1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const org2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: org1.id,
          userId: user.id,
        },
      });

      const log = await createAuditLog({
        data: {
          organizationId: org1.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
        },
      });

      await expect(
        getAuditLogDetailsUseCase.execute({
          organizationId: org2.id,
          logId: log.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.audit.logNotFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle logs without member (system actions)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const log = await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: null,
          memberId: null,
          action: AuditAction.CREATE,
          resourceType: AuditResourceType.DOCUMENT,
          isSystemAction: true,
        },
      });

      const result = await getAuditLogDetailsUseCase.execute({
        organizationId: organization.id,
        logId: log.id,
      });

      expect(result.userId).toBeNull();
      expect(result.memberId).toBeNull();
      expect(result.member?.name).toBeFalsy();
      expect(result.member?.email).toBeFalsy();
      expect(result.memberName).toBeNull();
      expect(result.isSystemAction).toBe(true);
    });

    it('should handle logs with null metadata', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const log = await createAuditLog({
        data: {
          organizationId: organization.id,
          userId: user.id,
          memberId: member.id,
          action: AuditAction.VIEW,
          resourceType: AuditResourceType.DOCUMENT,
          metadata: {},
        },
      });

      const result = await getAuditLogDetailsUseCase.execute({
        organizationId: organization.id,
        logId: log.id,
      });

      expect(result.metadata).toEqual({});
    });
  });
});
