import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { ListUserOrganizationsUseCase } from './list-user-organizations.useCase';

describe('ListUserOrganizationsUseCase', () => {
  let module: TestingModule;
  let useCase: ListUserOrganizationsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListUserOrganizationsUseCase],
    }).compile();
    useCase = module.get(ListUserOrganizationsUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  it('returns the slug of each organization the user belongs to', async () => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    const user = await createUser({
      data: { email: generateUniqueEmail('user') },
    });
    await createOrganizationMember({
      data: { organizationId: organization.id, userId: user.id },
    });

    const result = await useCase.execute({ userId: user.id });

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
    });
    expect(result[0].slug).toEqual(expect.any(String));
  });

  it('returns the default language and time zone of each organization', async () => {
    const organization = await createOrganization({
      data: {
        name: generateUniqueOrgName(),
        defaultLanguage: 'en',
        timezone: 'Europe/Lisbon',
      },
    });
    const user = await createUser({
      data: { email: generateUniqueEmail('user') },
    });
    await createOrganizationMember({
      data: { organizationId: organization.id, userId: user.id },
    });

    const [result] = await useCase.execute({ userId: user.id });
    expect(result).toMatchObject({
      defaultLanguage: 'en',
      timezone: 'Europe/Lisbon',
    });
  });
});
