import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationInvitation, {
  InvitationStatus,
} from '../../../database/models/organization-invitation.model';

type Params = {
  invitationId: string;
  userId: string;
  organizationId: string;
};

type Response = {
  id: string;
  status: InvitationStatus;
  cancelledAt: Date;
};

@Injectable()
export class CancelInvitationUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(CancelInvitationUseCase.name);

  constructor(
    @InjectModel(OrganizationInvitation)
    private readonly invitationModel: typeof OrganizationInvitation,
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

    const { invitationId, userId, organizationId } = params;

    // Find invitation
    const invitation = await this.invitationModel.findOne({
      where: {
        id: invitationId,
        organizationId,
      },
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

    // Update invitation status
    const cancelledAt = new Date();
    await invitation.update(
      {
        status: InvitationStatus.CANCELLED,
        cancelledAt,
        cancelledBy: userId,
      },
      { transaction },
    );

    return {
      id: invitation.id,
      status: invitation.status,
      cancelledAt,
    };
  }
}
