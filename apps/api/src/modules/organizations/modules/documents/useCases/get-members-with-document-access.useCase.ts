import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import User from '../../../../../database/models/user.model';
import { CheckDocumentAccessUseCase } from './check-document-access.useCase';

type Params = {
  documentId: string;
  organizationId: string;
  excludeMemberId?: string;
};

type Response = {
  memberIds: string[];
  totalMembers: number;
  membersWithAccess: number;
};

@Injectable()
export class GetMembersWithDocumentAccessUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(
    GetMembersWithDocumentAccessUseCase.name,
  );

  constructor(
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { documentId, organizationId, excludeMemberId } = params;

    // Get all active members of the organization
    const members = await this.memberModel.findAll({
      where: {
        organizationId,
        isActive: true,
      },
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id'],
        },
      ],
      transaction,
    });

    const totalMembers = members.length;
    const memberIds: string[] = [];

    // Check access for each member
    for (const member of members) {
      // Skip excluded member (usually the creator)
      if (excludeMemberId && member.id === excludeMemberId) {
        continue;
      }

      try {
        const accessResult = await this.checkDocumentAccessUseCase.execute(
          {
            documentId,
            userId: member.userId,
            organizationId,
          },
          transaction,
        );

        if (accessResult.hasAccess) {
          memberIds.push(member.id);
        }
      } catch (error) {
        this.logger.error(
          `Error checking access for member ${member.id}: ${error.message}`,
        );
        // Continue with other members
      }
    }

    return {
      memberIds,
      totalMembers,
      membersWithAccess: memberIds.length,
    };
  }
}
