import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, WhereOptions } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import AuditLog, {
  AuditSeverity,
  ResourceType,
} from '../../../database/models/audit-log.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import User from '../../../database/models/user.model';
import { AuditAction } from '../../../database/enums/audit-action.enum';

type Params = {
  organizationId: string;
  dateFrom?: Date;
  dateTo?: Date;
  action?: AuditAction;
  resourceType?: ResourceType;
  memberId?: string;
  severity?: AuditSeverity;
  limit?: number;
  offset?: number;
};

type Response = {
  logs: Array<{
    id: string;
    organizationId: string;
    userId: string | null;
    memberId: string | null;
    memberName: string | null;
    action: AuditAction;
    resourceType: ResourceType;
    resourceId: string | null;
    metadata: any;
    ipAddress: string | null;
    userAgent: string | null;
    geolocation: any;
    severity: AuditSeverity;
    isSystemAction: boolean;
    createdAt: Date;
  }>;
  total: number;
  hasMore: boolean;
};

@Injectable()
export class ListAuditLogsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(AuditLog)
    private readonly auditLogModel: typeof AuditLog,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const {
      organizationId,
      dateFrom,
      dateTo,
      action,
      resourceType,
      memberId,
      severity,
      limit = 50,
      offset = 0,
    } = params;

    // Build where clause
    const where: WhereOptions<AuditLog> = {
      organizationId,
    };

    if (dateFrom && dateTo) {
      where.createdAt = {
        [Op.between]: [dateFrom, dateTo],
      };
    } else if (dateFrom) {
      where.createdAt = {
        [Op.gte]: dateFrom,
      };
    } else if (dateTo) {
      where.createdAt = {
        [Op.lte]: dateTo,
      };
    }

    if (action) {
      where.action = action;
    }

    if (resourceType) {
      where.resourceType = resourceType;
    }

    if (memberId) {
      where.memberId = memberId;
    }

    if (severity) {
      where.severity = severity;
    }

    // Get logs with pagination
    const { rows, count } = await this.auditLogModel.findAndCountAll({
      where,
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
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    return {
      logs: rows.map((log) => ({
        id: log.id,
        organizationId: log.organizationId,
        userId: log.userId,
        memberId: log.memberId,
        memberName:
          [log.member?.user?.firstName, log.member?.user?.lastName]
            .filter(Boolean)
            .join(' ') || null,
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
      })),
      total: count,
      hasMore: offset + limit < count,
    };
  }
}
