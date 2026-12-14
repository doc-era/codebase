import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { AppException } from '../../../shared/i18n/app.exception';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import AuditLog from '../../../database/models/audit-log.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import User from '../../../database/models/user.model';

type Params = {
  organizationId: string;
  logId: string;
};

type Response = {
  id: string;
  organizationId: string;
  userId: string | null;
  memberId: string | null;
  /** Same field as the list endpoint, so the web names the actor the same way in both. */
  memberName: string | null;
  member: {
    id: string;
    name: string;
    email: string;
  } | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  metadata: any;
  ipAddress: string | null;
  userAgent: string | null;
  geolocation: any;
  severity: string;
  isSystemAction: boolean;
  createdAt: Date;
};

@Injectable()
export class GetAuditLogDetailsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(AuditLog)
    private readonly auditLogModel: typeof AuditLog,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, logId } = params;

    const log = await this.auditLogModel.findOne({
      where: {
        id: logId,
        organizationId,
      },
      include: [
        {
          model: OrganizationMember,
          as: 'member',
          required: false,
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'firstName', 'lastName', 'email'],
            },
          ],
        },
      ],
    });

    if (!log) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.audit.logNotFound');
    }

    return {
      id: log.id,
      organizationId: log.organizationId,
      userId: log.userId,
      memberId: log.memberId,
      memberName:
        [log.member?.user?.firstName, log.member?.user?.lastName]
          .filter(Boolean)
          .join(' ') || null,
      member: log.member
        ? {
            id: log.member.id,
            name:
              [log.member.user?.firstName, log.member.user?.lastName]
                .filter(Boolean)
                .join(' ') || 'Unknown',
            email: log.member.user?.email || '',
          }
        : null,
      action: log.action,
      resourceType: log.resourceType,
      resourceId: log.resourceId,
      metadata: log.metadata,
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      geolocation: log.geolocation,
      severity: log.severity,
      isSystemAction: log.isSystemAction,
      createdAt: log.createdAt,
    };
  }
}
