import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import AuditLog, {
  AuditLogAttributes,
  AuditSeverity,
  ResourceType,
} from '../../database/models/audit-log.model';
import { AuditAction } from '../../database/enums/audit-action.enum';
import { SecurityAlertService } from './services/security-alert.service';

/** Who did it, when it was not a signed-in member (kept in metadata.actor). */
export type AuditActor = {
  type: 'user' | 'admin' | 'external' | 'anonymous' | 'system';
  id?: string | null;
  name?: string | null;
  email?: string | null;
};

export interface CreateAuditLogParams {
  /** Null for events outside any organization (sign-in, back office). */
  organizationId: string | null;
  userId?: string | null;
  memberId?: string | null;
  /** Set when a client acted through the portal. */
  customerAccountId?: string | null;
  action: AuditAction;
  resourceType: ResourceType;
  resourceId?: string | null;
  /** Human name of the item at the time, so the log reads well after deletion. */
  resourceName?: string | null;
  actor?: AuditActor;
  metadata?: {
    before?: any;
    after?: any;
    reason?: string;
    details?: any;
  };
  ipAddress?: string | null;
  userAgent?: string | null;
  geolocation?: {
    country?: string;
    city?: string;
    lat?: number;
    lon?: number;
  } | null;
  severity?: AuditSeverity;
  isSystemAction?: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CRITICAL: AuditAction[] = [
  AuditAction.PERMANENT_DELETE,
  AuditAction.UPDATE_PERMISSIONS,
  AuditAction.REMOVE,
];
const WARNING: AuditAction[] = [
  AuditAction.DELETE,
  AuditAction.DOWNLOAD,
  AuditAction.EXPORT,
  AuditAction.SHARE,
  AuditAction.REJECT,
  AuditAction.DECLINE,
  AuditAction.DELEGATE,
  AuditAction.CANCEL,
  AuditAction.ACCESS_DENIED,
  AuditAction.LOGIN_FAILED,
  AuditAction.CHANGE_PASSWORD,
  AuditAction.RESET_PASSWORD,
];

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectModel(AuditLog)
    private readonly auditLogModel: typeof AuditLog,
    private readonly securityAlerts: SecurityAlertService,
  ) {}

  /**
   * Record one audit entry. Never throws: a failure to audit must not break
   * the action itself, so errors are logged instead.
   */
  async log(
    params: CreateAuditLogParams,
    transaction?: Transaction,
  ): Promise<void> {
    try {
      const severity = params.severity || this.determineSeverity(params.action);
      // resource_id is a UUID column; anything else goes into the details.
      const resourceId =
        params.resourceId && UUID.test(params.resourceId)
          ? params.resourceId
          : null;
      const metadata = { ...(params.metadata || {}) };
      if (params.resourceId && !resourceId) {
        metadata.details = {
          ...(metadata.details || {}),
          resourceRef: params.resourceId,
        };
      }
      if (params.resourceName) {
        metadata.details = {
          ...(metadata.details || {}),
          name: params.resourceName,
        };
      }
      if (params.actor && params.actor.type !== 'user') {
        (metadata as any).actor = params.actor;
      }

      await this.auditLogModel.create(
        {
          organizationId: params.organizationId || null,
          userId: params.userId || null,
          memberId: params.memberId || null,
          customerAccountId: params.customerAccountId || null,
          action: params.action,
          resourceType: params.resourceType,
          resourceId,
          metadata,
          ipAddress: params.ipAddress || null,
          userAgent: params.userAgent || null,
          geolocation: params.geolocation || null,
          severity,
          isSystemAction: params.isSystemAction || false,
        } as AuditLogAttributes,
        { transaction },
      );
    } catch (error) {
      this.logger.error('Failed to create audit log', error?.stack, {
        action: params.action,
        resourceType: params.resourceType,
      });
      return;
    }

    // Security checks run after the entry exists, outside any transaction.
    if (!transaction) await this.runSecurityChecks(params);
  }

  private async runSecurityChecks(p: CreateAuditLogParams) {
    if (!p.organizationId || p.isSystemAction) return;
    try {
      if (p.action === AuditAction.DOWNLOAD && p.resourceType === 'document') {
        await this.securityAlerts.checkMassDownload(
          p.organizationId,
          p.userId ?? null,
          p.memberId ?? null,
        );
      }
      if (p.memberId && p.ipAddress) {
        await this.securityAlerts.checkSuspiciousLocation(
          p.organizationId,
          p.userId ?? null,
          p.memberId,
          p.ipAddress,
          p.geolocation ?? null,
        );
      }
      if (
        p.action === AuditAction.UPDATE_PERMISSIONS &&
        p.resourceType === 'member' &&
        p.resourceId
      ) {
        await this.securityAlerts.checkPrivilegeEscalation(
          p.organizationId,
          p.userId ?? null,
          p.memberId ?? null,
          p.resourceId,
        );
      }
      if (p.action === AuditAction.ACCESS_DENIED) {
        await this.securityAlerts.checkFailedAttempts(
          p.organizationId,
          p.userId ?? null,
          p.memberId ?? null,
        );
      }
    } catch (error) {
      this.logger.error('Security check failed', error?.stack);
    }
  }

  private determineSeverity(action: AuditAction): AuditSeverity {
    if (CRITICAL.includes(action)) return 'critical';
    if (WARNING.includes(action)) return 'warning';
    return 'info';
  }
}
