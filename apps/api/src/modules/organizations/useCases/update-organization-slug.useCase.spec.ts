import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { Sequelize } from 'sequelize-typescript';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import Organization from '../../../database/models/organization.model';
import { UpdateOrganizationSlugUseCase } from './update-organization-slug.useCase';

describe('UpdateOrganizationSlugUseCase', () => {
  let module: TestingModule;
  let useCase: UpdateOrganizationSlugUseCase;
  let organizationModel: typeof Organization;

  const freshSlug = () => `slug-${randomUUID().slice(0, 12)}`;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [UpdateOrganizationSlugUseCase],
    }).compile();
    useCase = module.get(UpdateOrganizationSlugUseCase);
    organizationModel = module.get(Sequelize).models
      .Organization as typeof Organization;
  });

  afterAll(async () => {
    await module.close();
  });

  it('updates the slug', async () => {
    const organization = await createOrganization();
    const slug = freshSlug();

    await expect(
      useCase.execute({ organizationId: organization.id, slug }),
    ).resolves.toEqual({ slug });

    const reloaded = await organizationModel.findByPk(organization.id);
    expect(reloaded?.slug).toBe(slug);
  });

  it('is a no-op when the slug is unchanged', async () => {
    const organization = await createOrganization();

    await expect(
      useCase.execute({
        organizationId: organization.id,
        slug: organization.slug,
      }),
    ).resolves.toEqual({ slug: organization.slug });
  });

  it('rejects invalid slugs', async () => {
    const organization = await createOrganization();

    for (const slug of [
      'Firma',
      'ab',
      '-firma',
      'firma-',
      'fi rma',
      'a'.repeat(41),
    ]) {
      await expect(
        useCase.execute({ organizationId: organization.id, slug }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.organizations.slugInvalid',
      });
    }
  });

  it('rejects reserved slugs', async () => {
    const organization = await createOrganization();

    await expect(
      useCase.execute({ organizationId: organization.id, slug: 'www' }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.organizations.slugInvalid',
    });
  });

  it('rejects a slug taken by another organization', async () => {
    const other = await createOrganization();
    const organization = await createOrganization();

    await expect(
      useCase.execute({ organizationId: organization.id, slug: other.slug }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'errors.organizations.slugTaken',
    });
  });

  it('rejects a slug held by a soft-deleted organization', async () => {
    const deleted = await createOrganization();
    await deleted.destroy();
    const organization = await createOrganization();

    await expect(
      useCase.execute({ organizationId: organization.id, slug: deleted.slug }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'errors.organizations.slugTaken',
    });
  });

  it('throws when the organization does not exist', async () => {
    await expect(
      useCase.execute({ organizationId: randomUUID(), slug: freshSlug() }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.organizations.organizationNotFound',
    });
  });
});
