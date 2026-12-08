import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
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
      throw new NotFoundException('Convite não encontrado');
    }

    // Validate invitation status
    if (invitation.status !== InvitationStatus.PENDING) {
      throw new BadRequestException(
        `Convite já foi ${invitation.status === InvitationStatus.ACCEPTED ? 'aceito' : 'cancelado'}`,
      );
    }

    if (invitation.expiresAt <= new Date()) {
      throw new BadRequestException(
        'Este convite expirou. Peça um novo convite a quem te convidou.',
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
      throw new ForbiddenException(
        'Este convite foi enviado para outro email. Entre com a conta do email convidado para aceitá-lo.',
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
      throw new ConflictException('Você já é membro desta organização');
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
