import { SendEmailUseCase } from '../../../../email/sendEmail.useCase';
import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { AcceptInvitationUseCase } from '../../../../organizations/useCases/accept-invitation.useCase';
import { CreateSubscriptionUseCase } from '../../../../organizations/modules/subscriptions/useCases/create-subscription.useCase';
import { InitializeOrganizationDepartmentsUseCase } from '../../../../organizations/modules/departments/useCases/initialize-organization-departments.useCase';
import { InitializeOrganizationPermissionSetsUseCase } from '../../../../organizations/useCases/initialize-organization-permission-sets.useCase';
import { MockEmailModule } from '../../../../../../tests/mocks/email.mockModule';
import { RegisterUseCase } from './register.useCase';
import { CreateOrganizationUseCase } from '../../../../organizations/useCases/create-organization.useCase';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createOrganizationInvitation } from '../../../../../../tests/factories/organizationInvitation.factory';
import { Sequelize } from 'sequelize-typescript';
import User from '../../../../../database/models/user.model';
import Organization from '../../../../../database/models/organization.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import OrganizationPermissionSet from '../../../../../database/models/organization-permission-set.model';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import OrganizationMemberPermissionSet from '../../../../../database/models/organization-member-permission-set.model';
import Subscription from '../../../../../database/models/subscription.model';
import { InvitationStatus } from '../../../../../database/models/organization-invitation.model';
import { isValidSlug } from '../../../../../shared/utils/slug';
import * as bcrypt from 'bcrypt';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';

describe('RegisterUseCase', () => {
  let module: TestingModule;
  let registerUseCase: RegisterUseCase;
  let userModel: typeof User;
  let organizationModel: typeof Organization;
  let organizationMemberModel: typeof OrganizationMember;
  let organizationPermissionSetModel: typeof OrganizationPermissionSet;
  let organizationDepartmentModel: typeof OrganizationDepartment;
  let organizationMemberPermissionSetModel: typeof OrganizationMemberPermissionSet;
  let subscriptionModel: typeof Subscription;
  let sequelize: Sequelize;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [
        AcceptInvitationUseCase,
        CreateOrganizationUseCase,
        CreateSubscriptionUseCase,
        InitializeOrganizationDepartmentsUseCase,
        InitializeOrganizationPermissionSetsUseCase,
        RegisterUseCase,
      ],
    }).compile();

    registerUseCase = module.get<RegisterUseCase>(RegisterUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    userModel = sequelize.models.User as typeof User;
    organizationModel = sequelize.models.Organization as typeof Organization;
    organizationMemberModel = sequelize.models
      .OrganizationMember as typeof OrganizationMember;
    organizationPermissionSetModel = sequelize.models
      .OrganizationPermissionSet as typeof OrganizationPermissionSet;
    organizationDepartmentModel = sequelize.models
      .OrganizationDepartment as typeof OrganizationDepartment;
    organizationMemberPermissionSetModel = sequelize.models
      .OrganizationMemberPermissionSet as typeof OrganizationMemberPermissionSet;
    subscriptionModel = sequelize.models.Subscription as typeof Subscription;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    describe('Standard Registration', () => {
      it('should create user with all required fields', async () => {
        const email = generateUniqueEmail('user');
        const params = {
          email,
          password: 'password123',
          firstName: 'John',
          lastName: 'Doe',
        };

        const result = await registerUseCase.execute(params);

        expect(result).toMatchObject({
          email,
          firstName: 'John',
          lastName: 'Doe',
          isActive: true,
        });
        expect(result.id).toBeDefined();
        expect(result.createdAt).toBeDefined();
        expect(result.invitedOrganization).toBeUndefined();

        // Verify user was created in database
        const user = await userModel.findByPk(result.id);
        expect(user).toBeDefined();
        expect(user?.email).toBe(email);
        expect(user?.firstName).toBe('John');
        expect(user?.lastName).toBe('Doe');
        expect(user?.isActive).toBe(true);
        expect(user?.emailVerifiedAt).toBeNull();
      });

      it('should hash password correctly', async () => {
        const email = generateUniqueEmail('password');
        const params = {
          email,
          password: 'password123',
          firstName: 'John',
          lastName: 'Doe',
        };

        await registerUseCase.execute(params);

        const user = await userModel.findOne({
          where: { email },
        });
        expect(user).toBeDefined();
        expect(user?.password).not.toBe('password123');
        expect(user?.password).toMatch(/^\$2[aby]\$\d+\$/); // bcrypt hash pattern

        // Verify password can be verified
        const isValid = await bcrypt.compare('password123', user!.password);
        expect(isValid).toBe(true);
      });

      it('should create default organization named "Workspace"', async () => {
        const email = generateUniqueEmail('workspace');
        const params = {
          email,
          password: 'password123',
          firstName: 'John',
          lastName: 'Doe',
        };

        await registerUseCase.execute(params);

        const organization = await organizationModel.findOne({
          where: { name: 'Workspace' },
        });
        expect(organization).toBeDefined();
        expect(organization?.isActive).toBe(true);
        expect(organization?.metadata).toEqual({});
        expect(organization?.storageBytes).toBe('0');
      });

      it('should give each default organization a valid, unique slug', async () => {
        for (const label of ['slug-a', 'slug-b']) {
          await registerUseCase.execute({
            email: generateUniqueEmail(label),
            password: 'password123',
            firstName: 'John',
            lastName: 'Doe',
          });
        }

        const organizations = await organizationModel.findAll({
          where: { name: 'Workspace' },
        });
        expect(organizations.length).toBeGreaterThanOrEqual(2);
        const slugs = organizations.map((o) => o.slug);
        for (const slug of slugs) {
          expect(isValidSlug(slug)).toBe(true);
        }
        expect(new Set(slugs).size).toBe(slugs.length);
      });

      it('should initialize permission sets (Owner, Admin, Member)', async () => {
        const email = generateUniqueEmail('permissions');
        const params = {
          email,
          password: 'password123',
          firstName: 'John',
          lastName: 'Doe',
        };

        await registerUseCase.execute(params);

        const organization = await organizationModel.findOne({
          where: { name: 'Workspace' },
        });
        expect(organization).toBeDefined();

        const permissionSets = await organizationPermissionSetModel.findAll({
          where: { organizationId: organization!.id },
        });

        expect(permissionSets).toHaveLength(4);

        const permissionSetNames = permissionSets.map((ps) => ps.name);
        expect(permissionSetNames).toContain('Proprietário');
        expect(permissionSetNames).toContain('Administrador');
        expect(permissionSetNames).toContain('Visualizador');
        expect(permissionSetNames).toContain('Editor');

        // Verify all permission sets are active
        permissionSets.forEach((ps) => {
          expect(ps.isActive).toBe(true);
        });
      });

      it('should assign Owner permission set to user', async () => {
        const email = generateUniqueEmail('owner');
        const params = {
          email,
          password: 'password123',
          firstName: 'John',
          lastName: 'Doe',
        };

        await registerUseCase.execute(params);

        const user = await userModel.findOne({
          where: { email },
        });

        const member = await organizationMemberModel.findOne({
          where: { userId: user!.id },
        });

        const organization = await organizationModel.findOne({
          where: { id: member!.organizationId },
        });

        const ownerPermissionSet = await organizationPermissionSetModel.findOne(
          {
            where: { organizationId: organization!.id, name: 'Proprietário' },
          },
        );
        const memberPermissionSet =
          await organizationMemberPermissionSetModel.findOne({
            where: {
              memberId: member!.id,
              permissionSetId: ownerPermissionSet!.id,
            },
          });

        expect(member).toBeDefined();
        expect(member?.isActive).toBe(true);
        expect(ownerPermissionSet).toBeDefined();
        expect(memberPermissionSet).toBeDefined();
      });

      it('should initialize default departments', async () => {
        const email = generateUniqueEmail('departments');
        const params = {
          email,
          password: 'password123',
          firstName: 'John',
          lastName: 'Doe',
        };

        await registerUseCase.execute(params);

        const organization = await organizationModel.findOne({
          where: { name: 'Workspace' },
        });
        const departments = await organizationDepartmentModel.findAll({
          where: { organizationId: organization!.id },
        });

        expect(departments.length).toBeGreaterThan(0);
      });

      it('should create subscription with trial', async () => {
        const email = generateUniqueEmail('subscription');
        const params = {
          email,
          password: 'password123',
          firstName: 'John',
          lastName: 'Doe',
        };

        await registerUseCase.execute(params);

        const organization = await organizationModel.findOne({
          where: { name: 'Workspace' },
        });
        const subscription = await subscriptionModel.findOne({
          where: { organizationId: organization!.id },
        });

        expect(subscription).toBeDefined();
        expect(subscription?.trialStartsAt).toBeDefined();
        expect(subscription?.trialEndsAt).toBeDefined();
        expect(subscription?.trialStartsAt).toBeBefore(
          subscription!.trialEndsAt!,
        );
      });

      it('should generate email verification token with 24h expiry', async () => {
        const email = generateUniqueEmail('verification');
        const params = {
          email,
          password: 'password123',
          firstName: 'John',
          lastName: 'Doe',
        };

        const beforeExecution = new Date();
        await registerUseCase.execute(params);
        const afterExecution = new Date();

        const user = await userModel.findOne({
          where: { email },
        });
        expect(user?.emailVerificationToken).toBeDefined();
        expect(user?.emailVerificationToken).toMatch(/^[a-zA-Z0-9]+$/);
        expect(user?.emailVerificationExpiresAt).toBeDefined();

        // Verify expiry is approximately 24 hours from now
        const actualExpiry = user!.emailVerificationExpiresAt!;

        expect(actualExpiry).toBeAfter(beforeExecution);
        expect(actualExpiry).toBeBefore(
          new Date(afterExecution.getTime() + 24 * 60 * 60 * 1000 + 1000),
        ); // Allow 1 second tolerance
      });

      it('should return correct response structure', async () => {
        const email = generateUniqueEmail('response');
        const params = {
          email,
          password: 'password123',
          firstName: 'John',
          lastName: 'Doe',
        };

        const result = await registerUseCase.execute(params);

        expect(result).toMatchObject({
          id: expect.any(String),
          email,
          firstName: 'John',
          lastName: 'Doe',
          isActive: true,
          createdAt: expect.any(Date),
        });
        expect(result.invitedOrganization).toBeUndefined();
      });
    });

    describe('Invitation-Based Registration', () => {
      it('should accept valid invitation and join organization', async () => {
        const email = generateUniqueEmail('invited');
        // Create organization and invitation
        const organization = await createOrganization({
          data: { name: 'Test Company' },
        });

        const user = await createUser({
          data: { email: generateUniqueEmail('owner') },
        });

        const ownerPermissionSet = await organizationPermissionSetModel.create({
          organizationId: organization.id,
          name: 'Owner',
          description: 'Owner permissions',
          isActive: true,
        });

        const invitation = await createOrganizationInvitation({
          data: {
            email,
            permissionSetId: ownerPermissionSet.id,
            status: InvitationStatus.PENDING,
            invitedBy: user.id,
          },
          organization,
        });

        const params = {
          email,
          password: 'password123',
          firstName: 'Jane',
          lastName: 'Smith',
          invitationToken: invitation.token,
        };

        const result = await registerUseCase.execute(params);

        expect(result).toMatchObject({
          email,
          firstName: 'Jane',
          lastName: 'Smith',
          isActive: true,
        });
        expect(result.invitedOrganization).toBeDefined();
        expect(result.invitedOrganization?.id).toBe(organization.id);
        expect(result.invitedOrganization?.name).toBe('Test Company');
        expect(result.invitedOrganization?.permissionSets).toBeDefined();
      });

      it('should assign invited permission set to user', async () => {
        const email = generateUniqueEmail('member');
        const organization = await createOrganization({
          data: { name: 'Test Company' },
        });

        const newUser = await createUser({
          data: { email: generateUniqueEmail('member') },
        });

        const memberPermissionSet = await organizationPermissionSetModel.create(
          {
            organizationId: organization.id,
            name: 'Member',
            description: 'Member permissions',
            isActive: true,
          },
        );

        const invitation = await createOrganizationInvitation({
          data: {
            email,
            permissionSetId: memberPermissionSet.id,
            status: InvitationStatus.PENDING,
            invitedBy: newUser.id,
          },
          organization,
        });

        const params = {
          email,
          password: 'password123',
          firstName: 'Jane',
          lastName: 'Smith',
          invitationToken: invitation.token,
        };

        await registerUseCase.execute(params);

        const user = await userModel.findOne({
          where: { email },
        });
        const member = await organizationMemberModel.findOne({
          where: { userId: user!.id, organizationId: organization.id },
        });
        const memberPermissionSetLink =
          await organizationMemberPermissionSetModel.findOne({
            where: {
              memberId: member!.id,
              permissionSetId: memberPermissionSet.id,
            },
          });

        expect(member).toBeDefined();
        expect(member?.isActive).toBe(true);
        expect(memberPermissionSetLink).toBeDefined();
      });

      it('should not create default organization', async () => {
        const email = generateUniqueEmail('no-workspace');
        const organization = await createOrganization({
          data: { name: 'Test Company' },
        });
        const user = await createUser({
          data: { email },
        });

        const permissionSet = await organizationPermissionSetModel.create({
          organizationId: organization.id,
          name: 'Member',
          description: 'Member permissions',
          isActive: true,
        });

        const invitationEmail = generateUniqueEmail('no-workspace');

        const invitation = await createOrganizationInvitation({
          data: {
            email: invitationEmail,
            permissionSetId: permissionSet.id,
            status: InvitationStatus.PENDING,
            invitedBy: user.id,
          },
          organization,
        });

        const params = {
          email: invitationEmail,
          password: 'password123',
          firstName: 'Jane',
          lastName: 'Smith',
          invitationToken: invitation.token,
        };

        await registerUseCase.execute(params);
        const createdUser = await userModel.findOne({
          where: { email: invitationEmail },
        });

        const organizationMembers = await organizationMemberModel.findAll({
          where: { userId: createdUser!.id },
        });

        expect(organizationMembers).toHaveLength(1);
      });

      it('should return invitedOrganization in response', async () => {
        const email = generateUniqueEmail('admin');
        const organization = await createOrganization({
          data: { name: 'Test Company' },
        });

        const user = await createUser({
          data: { email },
        });

        const permissionSet = await organizationPermissionSetModel.create({
          organizationId: organization.id,
          name: 'Admin',
          description: 'Admin permissions',
          isActive: true,
        });

        const invitationEmail = generateUniqueEmail('admin');

        const invitation = await createOrganizationInvitation({
          data: {
            email: invitationEmail,
            permissionSetId: permissionSet.id,
            status: InvitationStatus.PENDING,
            invitedBy: user.id,
          },
          organization,
        });

        const params = {
          email: invitationEmail,
          password: 'password123',
          firstName: 'Jane',
          lastName: 'Smith',
          invitationToken: invitation.token,
        };

        const result = await registerUseCase.execute(params);

        expect(result.invitedOrganization).toMatchObject({
          id: organization.id,
          name: 'Test Company',
          joinedAt: expect.any(String),
          permissionSets: expect.arrayContaining([
            expect.objectContaining({
              id: permissionSet.id,
              name: 'Admin',
              permissions: expect.any(Array),
            }),
          ]),
        });
      });
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when email already exists', async () => {
      const email = generateUniqueEmail('existing');
      // Create existing user
      await createUser({
        data: { email },
      });

      const params = {
        email,
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe',
      };

      await expect(registerUseCase.execute(params)).rejects.toMatchObject({
        status: 409,
        code: 'errors.auth.emailAlreadyRegistered',
      });
    });

    it('should rollback transaction on duplicate email', async () => {
      const email = generateUniqueEmail('duplicate');
      // Create existing user
      await createUser({
        data: { email },
      });

      const params = {
        email,
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe',
      };

      await expect(registerUseCase.execute(params)).rejects.toThrow();
    });

    it('should throw error when invalid invitation token is provided', async () => {
      const email = generateUniqueEmail('invalid-token');
      const params = {
        email,
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe',
        invitationToken: 'invalid-token',
      };

      await expect(registerUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.invitations.notFound',
      });
    });

    it('should throw error when non-pending invitation is provided', async () => {
      const email = generateUniqueEmail('cancelled');
      const organization = await createOrganization({
        data: { name: 'Test Company' },
      });

      const user = await createUser({
        data: { email },
      });

      const permissionSet = await organizationPermissionSetModel.create({
        organizationId: organization.id,
        name: 'Member',
        description: 'Member permissions',
        isActive: true,
      });

      const invitation = await createOrganizationInvitation({
        data: {
          organizationId: organization.id,
          email,
          permissionSetId: permissionSet.id,
          status: InvitationStatus.CANCELLED,
          invitedBy: user.id,
        },
      });

      const params = {
        email: generateUniqueEmail('cancelled'),
        password: 'password123',
        firstName: 'Jane',
        lastName: 'Smith',
        invitationToken: invitation.token,
      };

      expect(registerUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.invitations.alreadyCancelled',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should verify password is hashed and verifiable', async () => {
      const email = generateUniqueEmail('complex-password');
      const params = {
        email,
        password: 'complexPassword123!@#',
        firstName: 'John',
        lastName: 'Doe',
      };

      await registerUseCase.execute(params);

      const user = await userModel.findOne({
        where: { email },
      });
      expect(user?.password).not.toBe('complexPassword123!@#');

      const isValid = await bcrypt.compare(
        'complexPassword123!@#',
        user!.password,
      );
      expect(isValid).toBe(true);
    });

    it('should generate unique verification tokens', async () => {
      const email1 = generateUniqueEmail('token1');
      const email2 = generateUniqueEmail('token2');
      const params1 = {
        email: email1,
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe',
      };

      const params2 = {
        email: email2,
        password: 'password123',
        firstName: 'Jane',
        lastName: 'Smith',
      };

      await registerUseCase.execute(params1);
      await registerUseCase.execute(params2);

      const user1 = await userModel.findOne({
        where: { email: email1 },
      });
      const user2 = await userModel.findOne({
        where: { email: email2 },
      });

      expect(user1?.emailVerificationToken).toBeDefined();
      expect(user2?.emailVerificationToken).toBeDefined();
      expect(user1?.emailVerificationToken).not.toBe(
        user2?.emailVerificationToken,
      );
    });

    it('should set expiry exactly 24 hours from now', async () => {
      const email = generateUniqueEmail('expiry');
      const beforeExecution = new Date();

      const params = {
        email,
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe',
      };

      await registerUseCase.execute(params);
      const afterExecution = new Date();

      const user = await userModel.findOne({
        where: { email },
      });
      const expiry = user!.emailVerificationExpiresAt!;

      // Should be approximately 24 hours from execution time
      const expectedMin = new Date(
        beforeExecution.getTime() + 24 * 60 * 60 * 1000 - 1000,
      );
      const expectedMax = new Date(
        afterExecution.getTime() + 24 * 60 * 60 * 1000 + 1000,
      );

      expect(expiry).toBeAfter(expectedMin);
      expect(expiry).toBeBefore(expectedMax);
    });

    it('should handle empty invitation token', async () => {
      const email = generateUniqueEmail('empty-token');
      const params = {
        email,
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe',
        invitationToken: '',
      };

      const result = await registerUseCase.execute(params);

      // Should treat as standard registration
      expect(result.invitedOrganization).toBeUndefined();

      const organization = await organizationModel.findOne({
        where: { name: 'Workspace' },
      });
      expect(organization).toBeDefined();
    });

    it('should handle whitespace invitation token', async () => {
      const email = generateUniqueEmail('whitespace-token');
      const params = {
        email,
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe',
        invitationToken: '   ',
      };

      const result = await registerUseCase.execute(params);

      // Should treat as standard registration
      expect(result.invitedOrganization).toBeUndefined();

      const organization = await organizationModel.findOne({
        where: { name: 'Workspace' },
      });
      expect(organization).toBeDefined();
    });
  });

  describe('language', () => {
    const register = (language?: 'pt-BR' | 'en') =>
      registerUseCase.execute({
        email: generateUniqueEmail('register-lang'),
        password: 'password123',
        firstName: 'Ana',
        lastName: 'Lima',
        ...(language && { language }),
      });
    const workspaceOf = async (userId: string) =>
      (
        await organizationMemberModel.findOne({
          where: { userId },
          include: [Organization],
        })
      )?.organization;

    it('stores the language on the user and as the workspace default', async () => {
      const result = await register('en');
      expect((await userModel.findByPk(result.id))?.language).toBe('en');
      const workspace = await workspaceOf(result.id);
      expect(workspace?.defaultLanguage).toBe('en');
      expect(workspace?.timezone).toBe('America/Sao_Paulo');
    });

    it('defaults both to pt-BR without a language', async () => {
      const result = await register();
      expect((await userModel.findByPk(result.id))?.language).toBe('pt-BR');
      expect((await workspaceOf(result.id))?.defaultLanguage).toBe('pt-BR');
    });
  });

  describe('emails and departments in the registrant language', () => {
    const registerIn = (language?: 'pt-BR' | 'en') =>
      registerUseCase.execute({
        email: generateUniqueEmail('register-mail'),
        password: 'password123',
        firstName: 'Ana',
        lastName: 'Lima',
        ...(language && { language }),
      });

    let send: jest.SpyInstance;
    beforeEach(() => {
      send = jest
        .spyOn(module.get(SendEmailUseCase), 'execute')
        .mockResolvedValue(undefined as any);
    });
    afterEach(() => send.mockRestore());

    it('sends the verification email in English for an en registrant', async () => {
      await registerIn('en');
      const arg = send.mock.calls[0][0] as any;
      expect(arg.subject).toBe('Confirm your email');
      expect(arg.html).toContain('Welcome to Doc Era!');
      expect(arg.html).not.toContain('Bem-vindo');
      expect(arg.text).toContain('To confirm your sign-up');
    });

    it('sends it in Portuguese by default', async () => {
      await registerIn();
      const arg = send.mock.calls[0][0] as any;
      expect(arg.subject).toBe('Confirme seu email');
      expect(arg.html).toContain('Bem-vindo ao Sistema de Gestão!');
    });

    it('seeds the default departments in the workspace language', async () => {
      const names = async (language?: 'pt-BR' | 'en') => {
        const result = await registerIn(language);
        const member = await organizationMemberModel.findOne({
          where: { userId: result.id },
        });
        const departments = await organizationDepartmentModel.findAll({
          where: { organizationId: member!.organizationId },
        });
        return departments.map((d) => d.name).sort();
      };
      expect(await names('en')).toEqual([
        'Accounting',
        'Directors',
        'Finance',
        'HR',
      ]);
      expect(await names()).toEqual([
        'Contabilidade',
        'Diretores',
        'Financeiro',
        'RH',
      ]);
    });
  });
});
