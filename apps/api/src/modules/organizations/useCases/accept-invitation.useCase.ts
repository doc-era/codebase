import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationInvitation, {
  InvitationStatus,
} from '../../../database/models/organization-invitation.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import OrganizationMemberPermissionSet from '../../../database/models/organization-member-permission-set.model';
import Organization from '../../../database/models/organization.model';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import OrganizationPermission from '../../../database/models/organization-permission.model';
import User from '../../../database/models/user.model';

type Params = {
  token: string;
  userId: string;
};

type Response = {
  organization: {
    id: string;
    name: string;
    joinedAt: string;
    permissionSets: Array<{
      id: string;
      name: string;
      permissions: string[];
    }>;
  };
};

@Injectable()
export class AcceptInvitationUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(AcceptInvitationUseCase.name);

  constructor(
    @InjectModel(OrganizationInvitation)
    private readonly invitationModel: typeof OrganizationInvitation,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    @InjectModel(OrganizationMemberPermissionSet)
    private readonly memberPermissionSetModel: typeof OrganizationMemberPermissionSet,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    @InjectModel(User)
    private readonly userModel: typeof User,
    private readonly sequelize: Sequelize,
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

    const { token, userId } = params;

    // Find invitation by token, locked so it cannot be accepted twice
    const invitation = await this.invitationModel.findOne({
      where: { token },
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    if (!invitation) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.invitations.notFound',
      );
    }

    // Validate invitation status
    if (invitation.status !== InvitationStatus.PENDING) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        invitation.status === InvitationStatus.ACCEPTED
          ? 'errors.invitations.alreadyAccepted'
          : 'errors.invitations.alreadyCancelled',
      );
    }

    if (invitation.expiresAt <= new Date()) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.invitations.expired',
      );
    }

    // The invitation can only be accepted by the account it was sent to
    const user = await this.userModel.findByPk(userId, {
      attributes: ['id', 'email'],
      transaction,
    });

    if (
      !user ||
      user.email.trim().toLowerCase() !== invitation.email.trim().toLowerCase()
    ) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.invitations.wrongEmail',
      );
    }

    // Check if user is already a member
    const existingMember = await this.memberModel.findOne({
      where: {
        organizationId: invitation.organizationId,
        userId,
      },
      transaction,
    });

    if (existingMember) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'errors.invitations.alreadyMember',
      );
    }

    // Create organization member
    const member = await this.memberModel.create(
      {
        organizationId: invitation.organizationId,
        userId,
        isActive: true,
        joinedAt: new Date(),
      },
      { transaction },
    );

    // Assign permission set to member
    await this.memberPermissionSetModel.create(
      {
        memberId: member.id,
        permissionSetId: invitation.permissionSetId,
      },
      { transaction },
    );

    // Update invitation status
    await invitation.update(
      {
        status: InvitationStatus.ACCEPTED,
        acceptedAt: new Date(),
      },
      { transaction },
    );

    // Get full organization data with permissions
    const organization = await this.organizationModel.findByPk(
      invitation.organizationId,
      {
        include: [
          {
            model: OrganizationMember,
            as: 'members',
            where: { userId },
            include: [
              {
                model: OrganizationPermissionSet,
                as: 'permissionSets',
                include: [
                  {
                    model: OrganizationPermission,
                    as: 'permissions',
                    through: { attributes: [] },
                  },
                ],
              },
            ],
          },
        ],
        transaction,
      },
    );

    if (!organization || !organization.members || !organization.members[0]) {
      throw new Error('Failed to retrieve organization data');
    }

    const orgMember = organization.members[0];

    return {
      organization: {
        id: organization.id,
        name: organization.name,
        joinedAt: orgMember.joinedAt.toISOString(),
        permissionSets: orgMember.permissionSets.map((set) => ({
          id: set.id,
          name: set.name,
          permissions: set.permissions.map((p) => p.name),
        })),
      },
    };
  }
}
