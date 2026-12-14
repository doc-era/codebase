import type { Locale } from '@doc-era/i18n';
import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { signUserAccessToken } from '../../../../../shared/auth/jwt-config';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import User from '../../../../../database/models/user.model';
import { InjectModel } from '@nestjs/sequelize';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import Organization from '../../../../../database/models/organization.model';
import OrganizationPermissionSet from '../../../../../database/models/organization-permission-set.model';
import OrganizationPermission from '../../../../../database/models/organization-permission.model';

// Same cost as real password hashes (register uses 12), so comparing against
// it takes as long as checking a real account. Built once, on first use.
let dummyHash: Promise<string> | undefined;
const dummyPasswordHash = () =>
  (dummyHash ??= bcrypt.hash(randomBytes(32).toString('hex'), 12));

type Params = {
  email: string;
  password: string;
};

type Response = {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
    lastLoginAt: Date | null;
  };
  accessToken: string;
  organizations: Array<{
    id: string;
    name: string;
    legalName: string | null;
    document: string | null;
    defaultLanguage: Locale;
    timezone: string;
    joinedAt: string;
    permissionSets: Array<{
      id: string;
      name: string;
      systemKey: string | null;
      permissions: string[];
    }>;
  }>;
};

@Injectable()
export class LoginUseCase implements IUseCase<Params, Response> {
  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(User) private readonly userModel: typeof User,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { email, password } = params;

    // Find user by email
    const user = await this.userModel.findOne({
      where: { email },
      transaction,
    });

    // Always run bcrypt, against a dummy hash when there is no such user, and
    // say nothing about the account until the password is proven right: a
    // missing, unconfirmed or disabled account must look exactly like a wrong
    // password, in both answer and timing (#113).
    const isPasswordValid = await bcrypt.compare(
      password,
      user?.password ?? (await dummyPasswordHash()),
    );

    if (!user) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'errors.auth.invalidCredentials',
      );
    }

    // A locked account answers the same whatever the password, so the lock
    // never confirms a guess. It reveals that the account exists, but only
    // after repeated failures on it (and login is throttled per IP).
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'errors.auth.accountLocked',
      );
    }

    if (!isPasswordValid) {
      // Increment failed login attempts
      await this.userModel.increment('failedLoginAttempts', {
        where: { id: user.id },
        transaction,
      });

      // Lock account if too many failed attempts
      if (user.failedLoginAttempts >= 5) {
        const lockUntil = new Date();
        lockUntil.setMinutes(lockUntil.getMinutes() + 30);

        await this.userModel.update(
          { lockedUntil: lockUntil },
          { where: { id: user.id }, transaction },
        );
      }

      await transaction.commit();

      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'errors.auth.invalidCredentials',
      );
    }

    // From here the caller proved they own the account, so it is safe to
    // say why they can't sign in.
    if (!user.isActive) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'errors.auth.accountDisabled',
      );
    }

    if (!user.emailVerifiedAt) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.auth.emailNotConfirmed',
      );
    }

    await this.userModel.update(
      {
        lastLoginAt: new Date(),
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
      { where: { id: user.id }, transaction },
    );

    // Generate JWT token
    const payload = {
      sub: user.id,
      email: user.email,
      iat: Math.floor(Date.now() / 1000),
    };

    const accessToken = signUserAccessToken(payload);

    // Fetch user's organizations with permission sets and permissions
    const members = await this.organizationMemberModel.findAll({
      where: { userId: user.id, isActive: true },
      include: [
        {
          model: Organization,
          where: { isActive: true },
          required: true,
        },
        {
          model: OrganizationPermissionSet,
          through: { attributes: [] },
          where: { isActive: true },
          required: false,
          include: [
            {
              model: OrganizationPermission,
              through: { attributes: [] },
              required: false,
            },
          ],
        },
      ],
      order: [['joined_at', 'ASC']],
      transaction,
    });

    // Map organizations with their permission sets
    const organizations = members.map((member) => ({
      id: member.organization.id,
      name: member.organization.name,
      legalName: member.organization.legalName || null,
      document: member.organization.document || null,
      defaultLanguage: member.organization.defaultLanguage,
      timezone: member.organization.timezone,
      joinedAt: member.joinedAt.toISOString(),
      permissionSets: member.permissionSets.map((set) => ({
        id: set.id,
        name: set.name,
        systemKey: set.systemKey ?? null,
        permissions: set.permissions.map((p) => p.name),
      })),
    }));

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
      },
      accessToken,
      organizations,
    };
  }
}
