import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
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
    systemKey: string | null;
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
          attributes: ['id', 'name', 'description', 'systemKey'],
        },
        {
          model: User,
          as: 'inviter',
          attributes: ['firstName', 'lastName'],
        },
      ],
    });

    if (!invitation) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.invitations.notFound',
      );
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
        systemKey: invitation.permissionSet.systemKey ?? null,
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
