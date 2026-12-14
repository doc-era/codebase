import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, WhereOptions } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import SecurityAlert, {
  SecurityAlertType,
  SecurityAlertSeverity,
} from '../../../database/models/security-alert.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import User from '../../../database/models/user.model';

type Params = {
  organizationId: string;
  alertType?: SecurityAlertType;
  severity?: SecurityAlertSeverity;
  resolved?: boolean;
  limit?: number;
  offset?: number;
};

type Response = {
  alerts: Array<{
    id: string;
    organizationId: string;
    userId: string | null;
    memberId: string | null;
    memberName: string | null;
    alertType: SecurityAlertType;
    description: string;
    descriptionKey: string | null;
    descriptionParams: Record<string, unknown> | null;
    severity: SecurityAlertSeverity;
    metadata: any;
    resolvedAt: Date | null;
    resolvedByMemberId: string | null;
    resolvedByName: string | null;
    resolutionNotes: string | null;
    createdAt: Date;
  }>;
  total: number;
  hasMore: boolean;
};

@Injectable()
export class ListSecurityAlertsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(SecurityAlert)
    private readonly securityAlertModel: typeof SecurityAlert,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const {
      organizationId,
      alertType,
      severity,
      resolved,
      limit = 50,
      offset = 0,
    } = params;

    // Build where clause
    const where: WhereOptions<SecurityAlert> = {
      organizationId,
    };

    if (alertType) {
      where.alertType = alertType;
    }

    if (severity) {
      where.severity = severity;
    }

    if (resolved !== undefined) {
      where.resolvedAt = resolved ? { [Op.ne]: null } : null;
    }

    // Get alerts with pagination
    const { rows, count } = await this.securityAlertModel.findAndCountAll({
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
        {
          model: OrganizationMember,
          as: 'resolvedBy',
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
      alerts: rows.map((alert) => ({
        id: alert.id,
        organizationId: alert.organizationId,
        userId: alert.userId,
        memberId: alert.memberId,
        memberName:
          [alert.member?.user?.firstName, alert.member?.user?.lastName]
            .filter(Boolean)
            .join(' ') || null,
        alertType: alert.alertType,
        description: alert.description,
        descriptionKey: alert.descriptionKey ?? null,
        descriptionParams: alert.descriptionParams ?? null,
        severity: alert.severity,
        metadata: alert.metadata,
        resolvedAt: alert.resolvedAt,
        resolvedByMemberId: alert.resolvedByMemberId,
        resolvedByName:
          [alert.resolvedBy?.user?.firstName, alert.resolvedBy?.user?.lastName]
            .filter(Boolean)
            .join(' ') || null,
        resolutionNotes: alert.resolutionNotes,
        createdAt: alert.createdAt,
      })),
      total: count,
      hasMore: offset + limit < count,
    };
  }
}
