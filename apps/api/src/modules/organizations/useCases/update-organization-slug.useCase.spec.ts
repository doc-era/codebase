import { TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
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
      ).rejects.toThrow(new BadRequestException('Endereço inválido'));
    }
  });

  it('rejects reserved slugs', async () => {
    const organization = await createOrganization();

    await expect(
      useCase.execute({ organizationId: organization.id, slug: 'www' }),
    ).rejects.toThrow(new BadRequestException('Endereço inválido'));
  });

  it('rejects a slug taken by another organization', async () => {
    const other = await createOrganization();
    const organization = await createOrganization();

    await expect(
      useCase.execute({ organizationId: organization.id, slug: other.slug }),
    ).rejects.toThrow(new ConflictException('Este endereço já está em uso'));
  });

  it('rejects a slug held by a soft-deleted organization', async () => {
    const deleted = await createOrganization();
    await deleted.destroy();
    const organization = await createOrganization();

    await expect(
      useCase.execute({ organizationId: organization.id, slug: deleted.slug }),
    ).rejects.toThrow(ConflictException);
  });

  it('throws when the organization does not exist', async () => {
    await expect(
      useCase.execute({ organizationId: randomUUID(), slug: freshSlug() }),
    ).rejects.toThrow(NotFoundException);
  });
});
