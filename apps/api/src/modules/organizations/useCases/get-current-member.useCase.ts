import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../database/models/organization-member.model';

type Params = {
  organizationId: string;
  userId: string;
};

type Response = {
  id: string;
  organizationId: string;
  userId: string;
  biometricVerificationId: string | null;
  isActive: boolean;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class GetCurrentMemberUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(GetCurrentMemberUseCase.name);

  constructor(
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, userId } = params;

    const member = await this.organizationMemberModel.findOne({
      where: {
        organizationId,
        userId,
      },
      transaction,
    });

    if (!member) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.organizations.memberNotInOrganization',
      );
    }

    this.logger.debug(
      `Retrieved member ${member.id} for user ${userId} in organization ${organizationId}`,
    );

    return {
      id: member.id,
      organizationId: member.organizationId,
      userId: member.userId,
      biometricVerificationId: member.biometricVerificationId,
      isActive: member.isActive,
      joinedAt: member.joinedAt,
      createdAt: member.createdAt,
      updatedAt: member.updatedAt,
    };
  }
}
