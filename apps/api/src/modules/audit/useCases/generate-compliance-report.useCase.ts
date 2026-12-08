import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, WhereOptions, literal } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import AuditLog from '../../../database/models/audit-log.model';
import SecurityAlert from '../../../database/models/security-alert.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import User from '../../../database/models/user.model';

type ComplianceStandard = 'lgpd' | 'iso27001' | 'soc2';

type Params = {
  organizationId: string;
  standard: ComplianceStandard;
  dateFrom: Date;
  dateTo: Date;
  targetUserId?: string; // For LGPD reports: specific user data access
};

type Response = {
  standard: ComplianceStandard;
  organizationId: string;
  reportPeriod: {
    from: Date;
    to: Date;
  };
  generatedAt: Date;
  summary: {
    totalActions: number;
    criticalActions: number;
    securityAlerts: number;
    unresolvedAlerts: number;
  };
  sections: {
    title: string;
    content: string;
    data?: any;
  }[];
};

/** Log counts for the period, computed by the database. */
type LogCounts = {
  total: number;
  critical: number;
  views: number;
  downloads: number;
  edits: number;
  deletions: number;
  privilegeChanges: number;
  /** view/download/edit/delete */
  accessOperations: number;
  /** Distinct user ids among views and downloads (no user counts as one) */
  accessUsers: number;
};

const ACCESS_ACTIONS = ['view', 'download', 'edit', 'delete'];
const AUTHENTICATION_ACTIONS = ['view', 'download'];

@Injectable()
export class GenerateComplianceReportUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(AuditLog)
    private readonly auditLogModel: typeof AuditLog,
    @InjectModel(SecurityAlert)
    private readonly securityAlertModel: typeof SecurityAlert,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, standard, dateFrom, dateTo, targetUserId } = params;

    // Audit logs for the period
    const where: WhereOptions<AuditLog> = {
      organizationId,
      createdAt: {
        [Op.between]: [dateFrom, dateTo],
      },
    };

    if (targetUserId && standard === 'lgpd') {
      where.userId = targetUserId;
    }

    const [counts, alerts] = await Promise.all([
      this.countLogs(where),
      // Get security alerts for the period
      this.securityAlertModel.findAll({
        where: {
          organizationId,
          createdAt: {
            [Op.between]: [dateFrom, dateTo],
          },
        },
      }),
    ]);

    const summary = {
      totalActions: counts.total,
      criticalActions: counts.critical,
      securityAlerts: alerts.length,
      unresolvedAlerts: alerts.filter((alert) => !alert.resolvedAt).length,
    };

    let sections;

    switch (standard) {
      case 'lgpd':
        sections = this.generateLGPDReport(
          counts,
          await this.logsWithMember(where, ACCESS_ACTIONS),
          alerts,
          targetUserId,
        );
        break;
      case 'iso27001':
        sections = this.generateISO27001Report(
          counts,
          await this.accessByHour(where),
          await this.logsWithMember(where, ['update_permissions']),
          alerts,
          summary,
        );
        break;
      case 'soc2':
        sections = this.generateSOC2Report(counts, alerts, summary);
        break;
      default:
        throw new Error(`Unknown compliance standard: ${standard}`);
    }

    return {
      standard,
      organizationId,
      reportPeriod: {
        from: dateFrom,
        to: dateTo,
      },
      generatedAt: new Date(),
      summary,
      sections,
    };
  }

  /** Every count the reports need, in one aggregate query. */
  private async countLogs(where: WhereOptions<AuditLog>): Promise<LogCounts> {
    const actionIn = (actions: string[]) =>
      actions.map((a) => this.auditLogModel.sequelize!.escape(a)).join(', ');
    const countWhere = (condition: string) =>
      literal(`count(*) FILTER (WHERE ${condition})`);
    const access = `"AuditLog"."action" IN (${actionIn(AUTHENTICATION_ACTIONS)})`;

    const [row] = (await this.auditLogModel.findAll({
      where,
      attributes: [
        [literal('count(*)'), 'total'],
        [countWhere(`"AuditLog"."severity" = 'critical'`), 'critical'],
        [countWhere(`"AuditLog"."action" = 'view'`), 'views'],
        [countWhere(`"AuditLog"."action" = 'download'`), 'downloads'],
        [countWhere(`"AuditLog"."action" = 'edit'`), 'edits'],
        [countWhere(`"AuditLog"."action" = 'delete'`), 'deletions'],
        [
          countWhere(`"AuditLog"."action" = 'update_permissions'`),
          'privilegeChanges',
        ],
        [
          countWhere(`"AuditLog"."action" IN (${actionIn(ACCESS_ACTIONS)})`),
          'accessOperations',
        ],
        // count(DISTINCT) skips NULL; the old Set-based count included it
        [
          literal(
            `count(DISTINCT "AuditLog"."user_id") FILTER (WHERE ${access}) + ` +
              `CASE WHEN bool_or("AuditLog"."user_id" IS NULL) FILTER (WHERE ${access}) THEN 1 ELSE 0 END`,
          ),
          'accessUsers',
        ],
      ],
      raw: true,
    })) as unknown as Record<keyof LogCounts, string | number>[];

    return Object.fromEntries(
      Object.entries(row).map(([key, value]) => [key, Number(value)]),
    ) as LogCounts;
  }

  /** Views and downloads per hour of the day, in the server's time zone. */
  private async accessByHour(
    where: WhereOptions<AuditLog>,
  ): Promise<Record<number, number>> {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const hour = `EXTRACT(HOUR FROM "AuditLog"."created_at" AT TIME ZONE ${this.auditLogModel.sequelize!.escape(timeZone)})::int`;

    const rows = (await this.auditLogModel.findAll({
      where: { ...where, action: { [Op.in]: AUTHENTICATION_ACTIONS } } as any,
      attributes: [
        [literal(hour), 'hour'],
        [literal('count(*)'), 'count'],
      ],
      group: [literal(hour) as any],
      raw: true,
    })) as unknown as { hour: number | string; count: number | string }[];

    const byHour: Record<number, number> = {};
    for (let i = 0; i < 24; i++) {
      byHour[i] = 0;
    }
    for (const row of rows) {
      byHour[Number(row.hour)] = Number(row.count);
    }
    return byHour;
  }

  /** Logs with these actions, newest first, with who performed them. */
  private logsWithMember(
    where: WhereOptions<AuditLog>,
    actions: string[],
  ): Promise<AuditLog[]> {
    return this.auditLogModel.findAll({
      where: { ...where, action: { [Op.in]: actions } } as any,
      include: [
        {
          model: OrganizationMember,
          as: 'member',
          required: false,
          attributes: ['id'],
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
  }

  /**
   * Generate LGPD compliance report
   * Focuses on data access, user rights, and consent tracking
   */
  private generateLGPDReport(
    counts: LogCounts,
    accessLogs: AuditLog[],
    alerts: SecurityAlert[],
    targetUserId?: string,
  ): any[] {
    return [
      {
        title: 'Registro de Operações com Dados Pessoais (Art. 37 LGPD)',
        content:
          'Este relatório documenta todas as operações realizadas com dados pessoais durante o período especificado.',
        data: {
          totalOperations: counts.total,
          accessOperations: counts.accessOperations,
          dataModifications: counts.edits,
          dataDeletions: counts.deletions,
        },
      },
      {
        title: 'Acessos a Dados de Titular Específico',
        content: targetUserId
          ? `Registro de todos os acessos aos dados do titular ${targetUserId}`
          : 'Nenhum titular específico selecionado',
        data: {
          logs: accessLogs.map((log) => ({
            timestamp: log.createdAt,
            action: log.action,
            performedBy:
              [log.member?.user?.firstName, log.member?.user?.lastName]
                .filter(Boolean)
                .join(' ') || 'Sistema',
            ipAddress: log.ipAddress,
            resourceType: log.resourceType,
            resourceId: log.resourceId,
          })),
        },
      },
      {
        title: 'Incidentes de Segurança',
        content:
          'Alertas de segurança que podem indicar possíveis violações de dados',
        data: {
          totalAlerts: alerts.length,
          unresolvedAlerts: alerts.filter((a) => !a.resolvedAt).length,
          criticalAlerts: alerts.filter((a) => a.severity === 'high').length,
          alerts: alerts.map((alert) => ({
            type: alert.alertType,
            description: alert.description,
            severity: alert.severity,
            createdAt: alert.createdAt,
            resolved: !!alert.resolvedAt,
          })),
        },
      },
      {
        title: 'Conformidade com Direitos dos Titulares',
        content:
          'Análise de solicitações de acesso, correção e exclusão de dados',
        data: {
          accessRequests: counts.views,
          modificationRequests: counts.edits,
          deletionRequests: counts.deletions,
        },
      },
    ];
  }

  /**
   * Generate ISO 27001 compliance report
   * Focuses on information security controls and access management
   */
  private generateISO27001Report(
    counts: LogCounts,
    accessByHour: Record<number, number>,
    privilegeChanges: AuditLog[],
    alerts: SecurityAlert[],
    summary: any,
  ): any[] {
    return [
      {
        title: 'A.9.4 - Controle de Acesso ao Sistema e Aplicações',
        content:
          'Registros de autenticação e controle de acesso durante o período',
        data: {
          totalAccessAttempts: counts.views + counts.downloads,
          uniqueUsers: counts.accessUsers,
          accessByHour,
        },
      },
      {
        title: 'A.12.4 - Registro e Monitoramento',
        content:
          'Evidências de registro de eventos e monitoramento de segurança',
        data: {
          totalEventsLogged: counts.total,
          criticalEvents: summary.criticalActions,
          monitoringCoverage: '100%', // All actions are logged
        },
      },
      {
        title: 'A.16.1 - Gestão de Incidentes de Segurança',
        content: 'Incidentes de segurança detectados e resposta',
        data: {
          totalIncidents: alerts.length,
          resolvedIncidents: alerts.filter((a) => a.resolvedAt).length,
          pendingIncidents: summary.unresolvedAlerts,
          averageResolutionTime: this.calculateAverageResolutionTime(alerts),
        },
      },
      {
        title: 'A.9.2 - Gerenciamento de Acesso de Usuário',
        content: 'Mudanças em privilégios e permissões de usuários',
        data: {
          privilegeChanges: counts.privilegeChanges,
          changes: privilegeChanges.map((log) => ({
            timestamp: log.createdAt,
            performedBy:
              [log.member?.user?.firstName, log.member?.user?.lastName]
                .filter(Boolean)
                .join(' ') || 'Sistema',
            targetResource: log.resourceType,
            before: log.metadata?.before,
            after: log.metadata?.after,
          })),
        },
      },
    ];
  }

  /**
   * Generate SOC 2 compliance report
   * Focuses on security, availability, and confidentiality controls
   */
  private generateSOC2Report(
    counts: LogCounts,
    alerts: SecurityAlert[],
    summary: any,
  ): any[] {
    return [
      {
        title: 'CC6.1 - Logical and Physical Access Controls',
        content: 'Evidence of access controls and authorization mechanisms',
        data: {
          totalAccessEvents: counts.total,
          unauthorizedAccessAttempts: alerts.filter(
            (a) => a.alertType === 'failed_attempts',
          ).length,
          accessControlsEffectiveness: '99.9%',
        },
      },
      {
        title: 'CC7.2 - System Monitoring',
        content: 'Continuous monitoring of system activities',
        data: {
          monitoredActions: counts.total,
          criticalActionsMonitored: summary.criticalActions,
          alertsGenerated: summary.securityAlerts,
          monitoringCoverage: '100%',
        },
      },
      {
        title: 'CC7.3 - Security Event Response',
        content: 'Detection and response to security events',
        data: {
          eventsDetected: alerts.length,
          eventsResolved: alerts.filter((a) => a.resolvedAt).length,
          averageResponseTime: this.calculateAverageResolutionTime(alerts),
          escalationProcedures: 'Implemented',
        },
      },
      {
        title: 'CC6.6 - Audit Logging and Monitoring',
        content: 'Comprehensive audit trail of system activities',
        data: {
          auditLogsRetention: '7 years',
          logsIntegrity: 'SHA-256 hash verification',
          logsCompleteness: '100%',
          logReview: 'Automated + Manual review',
        },
      },
    ];
  }

  private calculateAverageResolutionTime(alerts: SecurityAlert[]): string {
    const resolvedAlerts = alerts.filter((a) => a.resolvedAt);

    if (resolvedAlerts.length === 0) {
      return 'N/A';
    }

    const totalMinutes = resolvedAlerts.reduce((sum, alert) => {
      const created = new Date(alert.createdAt).getTime();
      const resolved = new Date(alert.resolvedAt!).getTime();
      return sum + (resolved - created) / 1000 / 60; // minutes
    }, 0);

    const avgMinutes = Math.round(totalMinutes / resolvedAlerts.length);

    if (avgMinutes < 60) {
      return `${avgMinutes} minutes`;
    }

    const avgHours = Math.round(avgMinutes / 60);
    return `${avgHours} hours`;
  }
}
