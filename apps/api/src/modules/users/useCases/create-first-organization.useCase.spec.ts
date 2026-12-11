import { TestingModule } from '@nestjs/testing';
import { HttpStatus } from '@nestjs/common';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { AppException } from '../../../shared/i18n/app.exception';
import Organization from '../../../database/models/organization.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import OrganizationDepartment from '../../../database/models/organization-department.model';
import Subscription from '../../../database/models/subscription.model';
import { SubscriptionStatus } from '../../../database/enums/SubscriptionStatus';
import { CreateOrganizationUseCase } from '../../organizations/useCases/create-organization.useCase';
import { InitializeOrganizationPermissionSetsUseCase } from '../../organizations/useCases/initialize-organization-permission-sets.useCase';
import { InitializeOrganizationDepartmentsUseCase } from '../../organizations/modules/departments/useCases/initialize-organization-departments.useCase';
import { CreateSubscriptionUseCase } from '../../organizations/modules/subscriptions/useCases/create-subscription.useCase';
import { CreateFirstOrganizationUseCase } from './create-first-organization.useCase';
import { ListUserOrganizationsUseCase } from './list-user-organizations.useCase';

describe('CreateFirstOrganizationUseCase', () => {
  let module: TestingModule;
  let useCase: CreateFirstOrganizationUseCase;
  let listUserOrganizations: ListUserOrganizationsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CreateFirstOrganizationUseCase,
        CreateOrganizationUseCase,
        InitializeOrganizationPermissionSetsUseCase,
        InitializeOrganizationDepartmentsUseCase,
        CreateSubscriptionUseCase,
        ListUserOrganizationsUseCase,
      ],
    }).compile();
    useCase = module.get(CreateFirstOrganizationUseCase);
    listUserOrganizations = module.get(ListUserOrganizationsUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  const newUser = () =>
    createUser({ data: { email: generateUniqueEmail('no-org') } });

  async function expectAppError(promise: Promise<unknown>, code: string) {
    const error = await promise.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppException);
    expect(error).toMatchObject({ code });
    expect((error as AppException).getStatus()).toBe(HttpStatus.CONFLICT);
  }

  it('creates a ready-to-use organization owned by a user with none', async () => {
    const user = await newUser();
    const name = generateUniqueOrgName();

    const result = await useCase.execute({
      userId: user.id,
      name: `  ${name}  `,
      language: 'en',
    });

    expect(result).toMatchObject({ name, slug: expect.any(String) });
    const org = await Organization.findByPk(result.id);
    expect(org).toMatchObject({ name, isActive: true, defaultLanguage: 'en' });

    // Shows up where the web looks for it, with the Owner set.
    const [listed] = await listUserOrganizations.execute({ userId: user.id });
    expect(listed.id).toBe(result.id);
    expect(listed.permissionSets.map((s) => s.name)).toEqual(['Proprietário']);

    expect(
      await OrganizationPermissionSet.count({
        where: { organizationId: result.id },
      }),
    ).toBeGreaterThan(1);
    expect(
      await OrganizationDepartment.count({
        where: { organizationId: result.id },
      }),
    ).toBeGreaterThan(0);
    const subscription = await Subscription.findOne({
      where: { organizationId: result.id },
    });
    expect(subscription?.status).toBe(SubscriptionStatus.TRIAL);
  });

  it('refuses a user who is already in an active organization', async () => {
    const user = await newUser();
    const org = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    await createOrganizationMember({
      data: {
        organizationId: org.id,
        userId: user.id,
        isActive: true,
        joinedAt: new Date(),
      },
    });

    await expectAppError(
      useCase.execute({ userId: user.id, name: generateUniqueOrgName() }),
      'errors.organizations.alreadyInOrganization',
    );
    expect(await OrganizationMember.count({ where: { userId: user.id } })).toBe(
      1,
    );
  });

  it('allows a user whose only memberships are inactive or in inactive organizations', async () => {
    const user = await newUser();
    const inactiveOrg = await createOrganization({
      data: { name: generateUniqueOrgName(), isActive: false },
    });
    const activeOrg = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    await createOrganizationMember({
      data: {
        organizationId: inactiveOrg.id,
        userId: user.id,
        isActive: true,
        joinedAt: new Date(),
      },
    });
    await createOrganizationMember({
      data: {
        organizationId: activeOrg.id,
        userId: user.id,
        isActive: false,
        joinedAt: new Date(),
      },
    });

    const result = await useCase.execute({
      userId: user.id,
      name: generateUniqueOrgName(),
    });

    const listed = await listUserOrganizations.execute({ userId: user.id });
    expect(listed.map((o) => o.id)).toEqual([result.id]);
  });

  it('creates only one organization when two requests race', async () => {
    const user = await newUser();

    const results = await Promise.allSettled([
      useCase.execute({ userId: user.id, name: generateUniqueOrgName() }),
      useCase.execute({ userId: user.id, name: generateUniqueOrgName() }),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((r) => r.status === 'rejected');
    expect(rejected?.reason).toMatchObject({
      code: 'errors.organizations.alreadyInOrganization',
    });
    expect(await OrganizationMember.count({ where: { userId: user.id } })).toBe(
      1,
    );
  });
});
