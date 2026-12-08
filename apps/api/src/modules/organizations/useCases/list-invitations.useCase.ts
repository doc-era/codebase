import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationInvitation, {
  InvitationStatus,
} from '../../../database/models/organization-invitation.model';
import User from '../../../database/models/user.model';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';

type Params = {
  organizationId: string;
  status?: InvitationStatus;
};

type Response = {
  invitations: Array<{
    id: string;
    email: string;
    status: InvitationStatus;
    expiresAt: Date;
    invitedBy: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
    };
    permissionSet: {
      id: string;
      name: string;
      description: string;
    };
    createdAt: Date;
    acceptedAt: Date | null;
    cancelledAt: Date | null;
    cancelledBy: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
    } | null;
  }>;
};

@Injectable()
export class ListInvitationsUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(ListInvitationsUseCase.name);

  constructor(
    @InjectModel(OrganizationInvitation)
    private readonly invitationModel: typeof OrganizationInvitation,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, status } = params;

    const where: any = { organizationId };
    if (status) {
      where.status = status;
    }

    const invitations = await this.invitationModel.findAll({
      where,
      include: [
        {
          model: User,
          as: 'inviter',
          attributes: ['id', 'firstName', 'lastName', 'email'],
        },
        {
          model: User,
          as: 'canceller',
          attributes: ['id', 'firstName', 'lastName', 'email'],
          required: false,
        },
        {
          model: OrganizationPermissionSet,
          as: 'permissionSet',
          attributes: ['id', 'name', 'description'],
        },
      ],
      order: [['created_at', 'DESC']],
    });

    return {
      invitations: invitations.map((inv) => ({
        id: inv.id,
        email: inv.email,
        status: inv.status,
        expiresAt: inv.expiresAt,
        invitedBy: {
          id: inv.inviter.id,
          firstName: inv.inviter.firstName,
          lastName: inv.inviter.lastName,
          email: inv.inviter.email,
        },
        permissionSet: {
          id: inv.permissionSet.id,
          name: inv.permissionSet.name,
          description: inv.permissionSet.description,
        },
        createdAt: inv.createdAt,
        acceptedAt: inv.acceptedAt,
        cancelledAt: inv.cancelledAt,
        cancelledBy: inv.canceller
          ? {
              id: inv.canceller.id,
              firstName: inv.canceller.firstName,
              lastName: inv.canceller.lastName,
              email: inv.canceller.email,
            }
          : null,
      })),
    };
  }
}
