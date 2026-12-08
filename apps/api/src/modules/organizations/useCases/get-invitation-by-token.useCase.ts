import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationInvitation, {
  InvitationStatus,
} from '../../../database/models/organization-invitation.model';
import Organization from '../../../database/models/organization.model';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import User from '../../../database/models/user.model';

type Params = {
  token: string;
};

type Response = {
  id: string;
  email: string;
  status: InvitationStatus;
  organization: {
    id: string;
    name: string;
  };
  permissionSet: {
    id: string;
    name: string;
    description: string;
  };
  invitedBy: {
    firstName: string;
    lastName: string;
  };
  createdAt: Date;
  expiresAt: Date;
  isExpired: boolean;
};

@Injectable()
export class GetInvitationByTokenUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(GetInvitationByTokenUseCase.name);

  constructor(
    @InjectModel(OrganizationInvitation)
    private readonly invitationModel: typeof OrganizationInvitation,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { token } = params;

    const invitation = await this.invitationModel.findOne({
      where: { token },
      include: [
        {
          model: Organization,
          as: 'organization',
          attributes: ['id', 'name'],
        },
        {
          model: OrganizationPermissionSet,
          as: 'permissionSet',
          attributes: ['id', 'name', 'description'],
        },
        {
          model: User,
          as: 'inviter',
          attributes: ['firstName', 'lastName'],
        },
      ],
    });

    if (!invitation) {
      throw new NotFoundException('Convite não encontrado');
    }

    return {
      id: invitation.id,
      email: invitation.email,
      status: invitation.status,
      organization: {
        id: invitation.organization.id,
        name: invitation.organization.name,
      },
      permissionSet: {
        id: invitation.permissionSet.id,
        name: invitation.permissionSet.name,
        description: invitation.permissionSet.description,
      },
      invitedBy: {
        firstName: invitation.inviter.firstName,
        lastName: invitation.inviter.lastName,
      },
      createdAt: invitation.createdAt,
      expiresAt: invitation.expiresAt,
      isExpired: invitation.expiresAt <= new Date(),
    };
  }
}
