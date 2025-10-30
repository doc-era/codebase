import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, WhereOptions } from 'sequelize';
import { createHash } from 'crypto';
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
  format: 'json' | 'csv';
};

type Response = {
  data: string;
  hash: string; // SHA-256 hash for integrity verification
  format: 'json' | 'csv';
  generatedAt: Date;
  recordCount: number;
};

@Injectable()
export class ExportAuditLogsUseCase implements IUseCase<Params, Response> {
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
      format,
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

    // Get all logs (no pagination for export)
    const logs = await this.auditLogModel.findAll({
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
    });

    let data: string;

    if (format === 'json') {
      const jsonData = {
        exportedAt: new Date().toISOString(),
        organizationId,
        filters: {
          dateFrom,
          dateTo,
          action,
          resourceType,
          memberId,
          severity,
        },
        recordCount: logs.length,
        logs: logs.map((log) => ({
          id: log.id,
          timestamp: log.createdAt.toISOString(),
          userId: log.userId,
          memberId: log.memberId,
          memberName:
            [log.member?.user?.firstName, log.member?.user?.lastName]
              .filter(Boolean)
              .join(' ') || null,
          memberEmail: log.member?.user?.email || null,
          action: log.action,
          resourceType: log.resourceType,
          resourceId: log.resourceId,
          metadata: log.metadata,
          ipAddress: log.ipAddress,
          userAgent: log.userAgent,
          geolocation: log.geolocation,
          severity: log.severity,
          isSystemAction: log.isSystemAction,
        })),
      };
      data = JSON.stringify(jsonData, null, 2);
    } else {
      // CSV format
      const headers = [
        'ID',
        'Timestamp',
        'User ID',
        'Member ID',
        'Member Name',
        'Member Email',
        'Action',
        'Resource Type',
        'Resource ID',
        'IP Address',
        'Severity',
        'Is System Action',
      ];

      const rows = logs.map((log) => [
        log.id,
        log.createdAt.toISOString(),
        log.userId || '',
        log.memberId || '',
        [log.member?.user?.firstName, log.member?.user?.lastName]
          .filter(Boolean)
          .join(' ') || '',
        log.member?.user?.email || '',
        log.action,
        log.resourceType,
        log.resourceId || '',
        log.ipAddress || '',
        log.severity,
        log.isSystemAction ? 'Yes' : 'No',
      ]);

      data = [
        headers.join(','),
        ...rows.map((row) =>
          row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','),
        ),
      ].join('\n');
    }

    // Generate SHA-256 hash for integrity
    const hash = createHash('sha256').update(data).digest('hex');

    return {
      data,
      hash,
      format,
      generatedAt: new Date(),
      recordCount: logs.length,
    };
  }
}
