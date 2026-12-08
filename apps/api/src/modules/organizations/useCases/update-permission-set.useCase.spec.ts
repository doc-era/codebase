import { TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createOrganizationPermissionSet } from '../../../../tests/factories/organizationPermissionSet.factory';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import { UpdatePermissionSetUseCase } from './update-permission-set.useCase';

describe('UpdatePermissionSetUseCase', () => {
  let module: TestingModule;
  let useCase: UpdatePermissionSetUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [UpdatePermissionSetUseCase],
    }).compile();

    useCase = module.get(UpdatePermissionSetUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  const setup = async (name: string) => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    const permissionSet = await createOrganizationPermissionSet({
      organization,
      data: { name, description: 'Descrição' },
    });
    return { organization, permissionSet };
  };

  it('renames a custom permission set', async () => {
    const { organization, permissionSet } = await setup('Financeiro');

    const result = await useCase.execute({
      organizationId: organization.id,
      permissionSetId: permissionSet.id,
      name: 'Financeiro sênior',
    });

    expect(result.name).toBe('Financeiro sênior');
  });

  it('refuses to rename a default permission set', async () => {
    const { organization, permissionSet } = await setup('Proprietário');

    await expect(
      useCase.execute({
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
        name: 'Dono',
      }),
    ).rejects.toThrow(
      new BadRequestException(
        'Cannot rename default permission set: Proprietário',
      ),
    );

    const reloaded = await OrganizationPermissionSet.findByPk(permissionSet.id);
    expect(reloaded?.name).toBe('Proprietário');
  });

  it('still updates the description of a default permission set', async () => {
    const { organization, permissionSet } = await setup('Administrador');

    const result = await useCase.execute({
      organizationId: organization.id,
      permissionSetId: permissionSet.id,
      name: 'Administrador',
      description: 'Nova descrição',
    });

    expect(result).toMatchObject({
      name: 'Administrador',
      description: 'Nova descrição',
    });
  });
});
