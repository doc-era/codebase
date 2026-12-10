import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { UpdateOrganizationUseCase } from './update-organization.useCase';
import { Sequelize } from 'sequelize-typescript';
import Organization from '../../../database/models/organization.model';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { UpdateOrganizationDto } from '../dto/update-organization.dto';
import { validateDto } from '../../../../tests/helpers/validation';

describe('UpdateOrganizationUseCase', () => {
  let module: TestingModule;
  let updateOrganizationUseCase: UpdateOrganizationUseCase;
  let sequelize: Sequelize;
  let organizationModel: typeof Organization;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [UpdateOrganizationUseCase],
    }).compile();

    updateOrganizationUseCase = module.get<UpdateOrganizationUseCase>(
      UpdateOrganizationUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    organizationModel = sequelize.models.Organization as typeof Organization;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update organization name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const newName = 'Updated Organization Name';

      const params = {
        organizationId: organization.id,
        name: newName,
      };

      const result = await updateOrganizationUseCase.execute(params);

      expect(result).toMatchObject({
        id: organization.id,
        name: newName,
      });

      // Verify organization was updated in database
      const updatedOrganization = await organizationModel.findByPk(
        organization.id,
      );
      expect(updatedOrganization?.name).toBe(newName);
    });

    it('should update organization with special characters in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const newName =
        'Organization & Company (Ltda.) with Special Characters: @#$%^&*()';

      const params = {
        organizationId: organization.id,
        name: newName,
      };

      const result = await updateOrganizationUseCase.execute(params);

      expect(result.name).toBe(newName);

      // Verify organization was updated in database
      const updatedOrganization = await organizationModel.findByPk(
        organization.id,
      );
      expect(updatedOrganization?.name).toBe(newName);
    });

    it('should update organization with unicode characters in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const newName = 'Organização com Caracteres Especiais: ção, ñ, émojis 🚀';

      const params = {
        organizationId: organization.id,
        name: newName,
      };

      const result = await updateOrganizationUseCase.execute(params);

      expect(result.name).toBe(newName);

      // Verify organization was updated in database
      const updatedOrganization = await organizationModel.findByPk(
        organization.id,
      );
      expect(updatedOrganization?.name).toBe(newName);
    });

    it('should update organization with same name', async () => {
      const originalName = generateUniqueOrgName();
      const organization = await createOrganization({
        data: { name: originalName },
      });

      const params = {
        organizationId: organization.id,
        name: originalName,
      };

      const result = await updateOrganizationUseCase.execute(params);

      expect(result.name).toBe(originalName);

      // Verify organization was updated in database
      const updatedOrganization = await organizationModel.findByPk(
        organization.id,
      );
      expect(updatedOrganization?.name).toBe(originalName);
    });

    it('should handle multiple organization updates', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const names = ['First Name', 'Second Name', 'Third Name', 'Final Name'];

      for (const name of names) {
        const params = {
          organizationId: organization.id,
          name,
        };

        const result = await updateOrganizationUseCase.execute(params);
        expect(result.name).toBe(name);
      }

      // Verify final name was set
      const updatedOrganization = await organizationModel.findByPk(
        organization.id,
      );
      expect(updatedOrganization?.name).toBe('Final Name');
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when organization not found', async () => {
      const params = {
        organizationId: randomUUID(),
        name: 'New Name',
      };

      await expect(updateOrganizationUseCase.execute(params)).rejects.toThrow(
        new NotFoundException('Organização não encontrada'),
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle organization with special characters in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const specialNames = [
        'Organization & Company (Ltda.)',
        'Organization/Company',
        'Organization-Company',
        'Organization_Company',
        'Organization@Company',
        'Organization#Company',
        'Organization$Company',
        'Organization%Company',
        'Organization^Company',
        'Organization&Company',
        'Organization*Company',
        'Organization(Company)',
        'Organization[Company]',
        'Organization{Company}',
        'Organization|Company',
        'Organization\\Company',
        'Organization:Company',
        'Organization;Company',
        'Organization"Company"',
        "Organization'Company'",
        'Organization<Company>',
        'Organization,Company',
        'Organization.Company',
        'Organization?Company',
        'Organization!Company',
        'Organization~Company',
        'Organization`Company`',
      ];

      for (const name of specialNames) {
        const params = {
          organizationId: organization.id,
          name,
        };

        const result = await updateOrganizationUseCase.execute(params);
        expect(result.name).toBe(name);
      }
    });

    it('should handle organization with unicode characters in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const unicodeNames = [
        'Organização com Caracteres Especiais',
        'Organización con Caracteres Especiales',
        'Organisation avec Caractères Spéciaux',
        'Organizzazione con Caratteri Speciali',
        'Organisatie met Speciale Karakters',
        'Organisation mit Sonderzeichen',
        'Организация со Специальными Символами',
        '组织与特殊字符',
        '組織と特殊文字',
        '조직과 특수 문자',
        'องค์กรกับตัวอักษรพิเศษ',
        'Organizacja ze Znakami Specjalnymi',
        'Organização com Emojis 🚀🎉💼',
        'Organização com Acentos: ção, ñ, é',
        'Organização com Símbolos: α, β, γ, δ',
      ];

      for (const name of unicodeNames) {
        const params = {
          organizationId: organization.id,
          name,
        };

        const result = await updateOrganizationUseCase.execute(params);
        expect(result.name).toBe(name);
      }
    });

    it('should handle organization with numbers in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const numericNames = [
        'Organization 1',
        'Organization 2',
        'Organization 123',
        'Organization 456',
        'Organization 789',
        'Organization 1000',
        'Organization 2023',
        'Organization 2024',
        'Organization 2025',
        'Organization 9999',
      ];

      for (const name of numericNames) {
        const params = {
          organizationId: organization.id,
          name,
        };

        const result = await updateOrganizationUseCase.execute(params);
        expect(result.name).toBe(name);
      }
    });

    it('should handle organization with spaces in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const spacedNames = [
        'Organization with Spaces',
        'Organization  with  Multiple  Spaces',
        ' Organization with Leading Space',
        'Organization with Trailing Space ',
        ' Organization with Both Spaces ',
        'Organization\twith\tTabs',
        'Organization\nwith\nNewlines',
        'Organization\rwith\rCarriage Returns',
      ];

      for (const name of spacedNames) {
        const params = {
          organizationId: organization.id,
          name,
        };

        const result = await updateOrganizationUseCase.execute(params);
        expect(result.name).toBe(name);
      }
    });

    it('should handle organization with mixed case in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const mixedCaseNames = [
        'ORGANIZATION',
        'organization',
        'Organization',
        'OrGaNiZaTiOn',
        'oRgAnIzAtIoN',
        'ORGANIZATION COMPANY',
        'organization company',
        'Organization Company',
        'OrGaNiZaTiOn CoMpAnY',
        'oRgAnIzAtIoN cOmPaNy',
      ];

      for (const name of mixedCaseNames) {
        const params = {
          organizationId: organization.id,
          name,
        };

        const result = await updateOrganizationUseCase.execute(params);
        expect(result.name).toBe(name);
      }
    });

    it('should handle organization with number name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: 12345 as any,
      };

      const result = await updateOrganizationUseCase.execute(params);

      expect(result.name).toBe('12345');

      // Verify organization was updated in database
      const updatedOrganization = await organizationModel.findByPk(
        organization.id,
      );
      expect(updatedOrganization?.name).toBe('12345');
    });
  });

  describe('language and time zone', () => {
    it('new organizations default to pt-BR and America/Sao_Paulo', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      expect(organization.defaultLanguage).toBe('pt-BR');
      expect(organization.timezone).toBe('America/Sao_Paulo');
    });

    it('persists defaultLanguage and timezone', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const result = await updateOrganizationUseCase.execute({
        organizationId: organization.id,
        name: organization.name,
        defaultLanguage: 'en',
        timezone: 'Europe/Lisbon',
      });
      expect(result).toMatchObject({
        defaultLanguage: 'en',
        timezone: 'Europe/Lisbon',
      });
      const saved = await organizationModel.findByPk(organization.id);
      expect(saved?.defaultLanguage).toBe('en');
      expect(saved?.timezone).toBe('Europe/Lisbon');

      // omitted fields keep their values
      await updateOrganizationUseCase.execute({
        organizationId: organization.id,
        name: 'Outro nome',
      });
      await saved!.reload();
      expect(saved?.defaultLanguage).toBe('en');
      expect(saved?.timezone).toBe('Europe/Lisbon');
    });

    it('the DTO rejects unsupported languages and unknown time zones (400)', async () => {
      const ok = await validateDto(UpdateOrganizationDto, {
        name: 'Org',
        defaultLanguage: 'en',
        timezone: 'Europe/Lisbon',
      });
      expect(ok.ok).toBe(true);

      for (const defaultLanguage of ['fr', 'pt', null]) {
        expect(
          await validateDto(UpdateOrganizationDto, {
            name: 'Org',
            defaultLanguage,
          }),
        ).toEqual({ ok: false, keys: ['validation.invalidLanguage'] });
      }
      for (const timezone of ['Mars/Base', '', null, 3]) {
        expect(
          await validateDto(UpdateOrganizationDto, { name: 'Org', timezone }),
        ).toEqual({ ok: false, keys: ['validation.invalidTimeZone'] });
      }
    });
  });
});
