import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import type { MessageKey } from '@doc-era/i18n';
import { I18nService } from '../../../shared/i18n/i18n.service';
import AuditLog from '../../../database/models/audit-log.model';
import SecurityAlert, {
  SecurityAlertType,
  SecurityAlertSeverity,
} from '../../../database/models/security-alert.model';

/** Catalog key (`audit.alerts.*`) a description is rendered from. */
type AlertMessageKey = Extract<MessageKey, `audit.alerts.${string}`>;

/**
 * Security Alert Service
 *
 * This service analyzes audit logs to detect suspicious patterns and create security alerts.
 * Detections include:
 * - Mass downloads (>50 documents in 5 minutes)
 * - Unusual access (access outside business hours)
 * - Failed attempts (>5 failed access attempts in 10 minutes)
 * - Suspicious location (access from uncommon IP/location)
 * - Privilege escalation (permission changes)
 */
@Injectable()
export class SecurityAlertService {
  private readonly logger = new Logger(SecurityAlertService.name);

  // Configuration thresholds
  private readonly MASS_DOWNLOAD_THRESHOLD = 50; // documents
  private readonly MASS_DOWNLOAD_WINDOW_MINUTES = 5;
  private readonly FAILED_ATTEMPTS_THRESHOLD = 5;
  private readonly FAILED_ATTEMPTS_WINDOW_MINUTES = 10;
  private readonly BUSINESS_HOURS_START = 6; // 6 AM
  private readonly BUSINESS_HOURS_END = 22; // 10 PM

  constructor(
    @InjectModel(AuditLog)
    private readonly auditLogModel: typeof AuditLog,
    @InjectModel(SecurityAlert)
    private readonly securityAlertModel: typeof SecurityAlert,
    private readonly i18n: I18nService,
  ) {}

  /**
   * Check for mass download activity
   * Triggers when a user downloads more than threshold documents in a short time
   */
  async checkMassDownload(
    organizationId: string,
    userId: string | null,
    memberId: string | null,
  ): Promise<void> {
    const windowStart = new Date();
    windowStart.setMinutes(
      windowStart.getMinutes() - this.MASS_DOWNLOAD_WINDOW_MINUTES,
    );

    const downloadCount = await this.auditLogModel.count({
      where: {
        organizationId,
        ...(memberId ? { memberId } : {}),
        action: 'download',
        resourceType: 'document',
        createdAt: {
          [Op.gte]: windowStart,
        },
      },
    });

    if (downloadCount >= this.MASS_DOWNLOAD_THRESHOLD) {
      await this.createAlert({
        organizationId,
        userId,
        memberId,
        alertType: 'mass_download',
        messageKey: 'audit.alerts.massDownload',
        messageParams: {
          count: downloadCount,
          minutes: this.MASS_DOWNLOAD_WINDOW_MINUTES,
        },
        severity: 'high',
        metadata: {
          count: downloadCount,
          threshold: this.MASS_DOWNLOAD_THRESHOLD,
          timeWindow: `${this.MASS_DOWNLOAD_WINDOW_MINUTES} minutes`,
        },
      });
    }
  }

  /**
   * Check for unusual access time
   * Triggers when a user accesses the system outside business hours
   */
  async checkUnusualAccessTime(
    organizationId: string,
    userId: string | null,
    memberId: string | null,
  ): Promise<void> {
    const now = new Date();
    const hour = now.getHours();

    if (hour < this.BUSINESS_HOURS_START || hour >= this.BUSINESS_HOURS_END) {
      await this.createAlert({
        organizationId,
        userId,
        memberId,
        alertType: 'unusual_access',
        messageKey: 'audit.alerts.unusualAccess',
        messageParams: {
          time: `${hour}:${now.getMinutes().toString().padStart(2, '0')}`,
        },
        severity: 'medium',
        metadata: {
          accessTime: now.toISOString(),
          hour,
        },
      });
    }
  }

  /**
   * Check for suspicious location
   * Triggers when a user accesses from a new or uncommon location
   */
  async checkSuspiciousLocation(
    organizationId: string,
    userId: string | null,
    memberId: string | null,
    ipAddress: string | null,
    geolocation: { country?: string; city?: string } | null,
  ): Promise<void> {
    if (!ipAddress || !geolocation?.country) {
      return;
    }

    // Check if this is a new location for the user
    const recentLogsFromSameLocation = await this.auditLogModel.count({
      where: {
        organizationId,
        ...(memberId ? { memberId } : {}),
        ipAddress,
        createdAt: {
          [Op.gte]: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
        },
      },
    });

    // Someone with no history yet is not "somewhere new": only flag an IP
    // that differs from where this member has already worked.
    const priorHistory =
      recentLogsFromSameLocation <= 1 && memberId
        ? await this.auditLogModel.count({
            where: {
              organizationId,
              memberId,
              ipAddress: { [Op.ne]: null },
            },
          })
        : 0;

    // The entry that triggered this check is already saved, so 1 = only it.
    if (recentLogsFromSameLocation <= 1 && priorHistory > 1) {
      await this.createAlert({
        organizationId,
        userId,
        memberId,
        alertType: 'suspicious_location',
        messageKey: 'audit.alerts.suspiciousLocation',
        messageParams: {
          city: geolocation.city || 'Unknown',
          country: geolocation.country,
        },
        severity: 'medium',
        metadata: {
          ipAddresses: [ipAddress],
          locations: [
            `${geolocation.city || 'Unknown'}, ${geolocation.country}`,
          ],
        },
      });
    }
  }

  /**
   * Check for privilege escalation
   * Triggers when permissions are changed
   */
  async checkPrivilegeEscalation(
    organizationId: string,
    userId: string | null,
    memberId: string | null,
    targetMemberId: string,
  ): Promise<void> {
    await this.createAlert({
      organizationId,
      userId,
      memberId,
      alertType: 'privilege_escalation',
      messageKey: 'audit.alerts.privilegeEscalation',
      messageParams: {},
      severity: 'high',
      metadata: {
        details: {
          targetMemberId,
        },
      },
    });
  }

  /**
   * Check for repeated access denials
   * Triggers when a member is refused FAILED_ATTEMPTS_THRESHOLD times in the window
   */
  async checkFailedAttempts(
    organizationId: string,
    userId: string | null,
    memberId: string | null,
  ): Promise<void> {
    if (!userId && !memberId) return;
    const windowStart = new Date(
      Date.now() - this.FAILED_ATTEMPTS_WINDOW_MINUTES * 60 * 1000,
    );
    const count = await this.auditLogModel.count({
      where: {
        organizationId,
        ...(memberId ? { memberId } : { userId }),
        action: 'access_denied',
        createdAt: { [Op.gte]: windowStart },
      },
    });
    if (count >= this.FAILED_ATTEMPTS_THRESHOLD) {
      await this.createAlert({
        organizationId,
        userId,
        memberId,
        alertType: 'failed_attempts',
        messageKey: 'audit.alerts.failedAttempts',
        messageParams: {
          count,
          minutes: this.FAILED_ATTEMPTS_WINDOW_MINUTES,
        },
        severity: 'medium',
        metadata: {
          count,
          threshold: this.FAILED_ATTEMPTS_THRESHOLD,
          timeWindow: `${this.FAILED_ATTEMPTS_WINDOW_MINUTES} minutes`,
        },
      });
    }
  }

  /**
   * Create a security alert
   * Only creates if a similar alert doesn't already exist (within 24h)
   */
  private async createAlert(params: {
    organizationId: string;
    userId: string | null;
    memberId: string | null;
    alertType: SecurityAlertType;
    /** The description, as a catalog key plus ICU params. */
    messageKey: AlertMessageKey;
    messageParams: Record<string, string | number>;
    severity: SecurityAlertSeverity;
    metadata: any;
  }): Promise<void> {
    try {
      // Check if a similar alert already exists in the last 24 hours
      const recentAlert = await this.securityAlertModel.findOne({
        where: {
          organizationId: params.organizationId,
          userId: params.userId,
          alertType: params.alertType,
          resolvedAt: null,
          createdAt: {
            [Op.gte]: new Date(Date.now() - 24 * 60 * 60 * 1000),
          },
        },
      });

      if (recentAlert) {
        this.logger.debug(
          `Similar alert already exists for ${params.alertType}, skipping`,
        );
        return;
      }

      await this.securityAlertModel.create({
        organizationId: params.organizationId,
        userId: params.userId,
        memberId: params.memberId,
        alertType: params.alertType,
        // Stored text stays Portuguese (the fallback for clients that cannot
        // render the key); the web shows the key in the viewer's language.
        description: this.i18n.t(
          'pt-BR',
          params.messageKey,
          params.messageParams,
        ),
        descriptionKey: params.messageKey,
        descriptionParams: params.messageParams,
        severity: params.severity,
        metadata: params.metadata,
        resolvedAt: null,
        resolvedByMemberId: null,
        resolutionNotes: null,
      });

      this.logger.warn(
        `Security alert created: ${params.alertType} for org ${params.organizationId}`,
      );

      // TODO: Send notification to admins
      // This could be done via email or in-app notification
    } catch (error) {
      this.logger.error('Failed to create security alert', error.stack, {
        params,
      });
    }
  }

  /**
   * Resolve a security alert
   */
  async resolveAlert(
    alertId: string,
    resolvedByMemberId: string,
    resolutionNotes: string,
  ): Promise<void> {
    await this.securityAlertModel.update(
      {
        resolvedAt: new Date(),
        resolvedByMemberId,
        resolutionNotes,
      },
      {
        where: { id: alertId },
      },
    );
  }
}
