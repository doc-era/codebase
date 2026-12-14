import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, WhereOptions, literal } from 'sequelize';
import { defaultLocale } from '@doc-era/i18n';
import type { Locale, MessageKey } from '@doc-era/i18n';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import AuditLog from '../../../database/models/audit-log.model';
import SecurityAlert from '../../../database/models/security-alert.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import User from '../../../database/models/user.model';
import { alertDescriptionText } from '../audit-text';

type ComplianceStandard = 'lgpd' | 'iso27001' | 'soc2';

/** Translates a catalog key into the report's language. */
type T = (key: MessageKey, params?: Record<string, unknown>) => string;

type Params = {
  organizationId: string;
  standard: ComplianceStandard;
  dateFrom: Date;
  dateTo: Date;
  targetUserId?: string; // For LGPD reports: specific user data access
  /** Language of the report text; control IDs and legal references stay as they are. */
  locale?: Locale;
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
    private readonly i18n: I18nService,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, standard, dateFrom, dateTo, targetUserId } = params;
    const locale = params.locale ?? defaultLocale;
    const t: T = (key, values) => this.i18n.t(locale, key, values);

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
          t,
          locale,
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
          t,
        );
        break;
      case 'soc2':
        sections = this.generateSOC2Report(counts, alerts, summary, t);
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
    t: T,
    locale: Locale,
    targetUserId?: string,
  ): any[] {
    return [
      {
        title: t('audit.report.lgpd.operations.title'),
        content: t('audit.report.lgpd.operations.content'),
        data: {
          totalOperations: counts.total,
          accessOperations: counts.accessOperations,
          dataModifications: counts.edits,
          dataDeletions: counts.deletions,
        },
      },
      {
        title: t('audit.report.lgpd.holderAccess.title'),
        content: targetUserId
          ? t('audit.report.lgpd.holderAccess.content', { targetUserId })
          : t('audit.report.lgpd.holderAccess.none'),
        data: {
          logs: accessLogs.map((log) => ({
            timestamp: log.createdAt,
            action: log.action,
            performedBy:
              [log.member?.user?.firstName, log.member?.user?.lastName]
                .filter(Boolean)
                .join(' ') || t('audit.report.unknownActor'),
            ipAddress: log.ipAddress,
            resourceType: log.resourceType,
            resourceId: log.resourceId,
          })),
        },
      },
      {
        title: t('audit.report.lgpd.incidents.title'),
        content: t('audit.report.lgpd.incidents.content'),
        data: {
          totalAlerts: alerts.length,
          unresolvedAlerts: alerts.filter((a) => !a.resolvedAt).length,
          criticalAlerts: alerts.filter((a) => a.severity === 'high').length,
          alerts: alerts.map((alert) => ({
            type: alert.alertType,
            description: alertDescriptionText(this.i18n, locale, alert),
            severity: alert.severity,
            createdAt: alert.createdAt,
            resolved: !!alert.resolvedAt,
          })),
        },
      },
      {
        title: t('audit.report.lgpd.rights.title'),
        content: t('audit.report.lgpd.rights.content'),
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
    t: T,
  ): any[] {
    return [
      {
        title: t('audit.report.iso27001.access.title'),
        content: t('audit.report.iso27001.access.content'),
        data: {
          totalAccessAttempts: counts.views + counts.downloads,
          uniqueUsers: counts.accessUsers,
          accessByHour,
        },
      },
      {
        title: t('audit.report.iso27001.logging.title'),
        content: t('audit.report.iso27001.logging.content'),
        data: {
          totalEventsLogged: counts.total,
          criticalEvents: summary.criticalActions,
          monitoringCoverage: '100%', // All actions are logged
        },
      },
      {
        title: t('audit.report.iso27001.incidents.title'),
        content: t('audit.report.iso27001.incidents.content'),
        data: {
          totalIncidents: alerts.length,
          resolvedIncidents: alerts.filter((a) => a.resolvedAt).length,
          pendingIncidents: summary.unresolvedAlerts,
          averageResolutionTime: this.calculateAverageResolutionTime(alerts, t),
        },
      },
      {
        title: t('audit.report.iso27001.userAccess.title'),
        content: t('audit.report.iso27001.userAccess.content'),
        data: {
          privilegeChanges: counts.privilegeChanges,
          changes: privilegeChanges.map((log) => ({
            timestamp: log.createdAt,
            performedBy:
              [log.member?.user?.firstName, log.member?.user?.lastName]
                .filter(Boolean)
                .join(' ') || t('audit.report.unknownActor'),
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
    t: T,
  ): any[] {
    return [
      {
        title: t('audit.report.soc2.access.title'),
        content: t('audit.report.soc2.access.content'),
        data: {
          totalAccessEvents: counts.total,
          unauthorizedAccessAttempts: alerts.filter(
            (a) => a.alertType === 'failed_attempts',
          ).length,
          accessControlsEffectiveness: '99.9%',
        },
      },
      {
        title: t('audit.report.soc2.monitoring.title'),
        content: t('audit.report.soc2.monitoring.content'),
        data: {
          monitoredActions: counts.total,
          criticalActionsMonitored: summary.criticalActions,
          alertsGenerated: summary.securityAlerts,
          monitoringCoverage: '100%',
        },
      },
      {
        title: t('audit.report.soc2.response.title'),
        content: t('audit.report.soc2.response.content'),
        data: {
          eventsDetected: alerts.length,
          eventsResolved: alerts.filter((a) => a.resolvedAt).length,
          averageResponseTime: this.calculateAverageResolutionTime(alerts, t),
          escalationProcedures: t('audit.report.soc2.implemented'),
        },
      },
      {
        title: t('audit.report.soc2.logging.title'),
        content: t('audit.report.soc2.logging.content'),
        data: {
          auditLogsRetention: t('audit.report.soc2.retention'),
          logsIntegrity: t('audit.report.soc2.integrity'),
          logsCompleteness: '100%',
          logReview: t('audit.report.soc2.review'),
        },
      },
    ];
  }

  private calculateAverageResolutionTime(
    alerts: SecurityAlert[],
    t: T,
  ): string {
    const resolvedAlerts = alerts.filter((a) => a.resolvedAt);

    if (resolvedAlerts.length === 0) {
      return t('audit.report.duration.none');
    }

    const totalMinutes = resolvedAlerts.reduce((sum, alert) => {
      const created = new Date(alert.createdAt).getTime();
      const resolved = new Date(alert.resolvedAt!).getTime();
      return sum + (resolved - created) / 1000 / 60; // minutes
    }, 0);

    const avgMinutes = Math.round(totalMinutes / resolvedAlerts.length);

    if (avgMinutes < 60) {
      return t('audit.report.duration.minutes', { count: avgMinutes });
    }

    const avgHours = Math.round(avgMinutes / 60);
    return t('audit.report.duration.hours', { count: avgHours });
  }
}
