import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import AuditLog, {
  AuditLogAttributes,
  AuditSeverity,
  ResourceType,
} from '../../database/models/audit-log.model';
import { Transaction } from 'sequelize';
import { AuditAction } from '../../database/enums/audit-action.enum';

export interface CreateAuditLogParams {
  organizationId: string;
  userId?: string | null;
  memberId?: string | null;
  action: AuditAction;
  resourceType: ResourceType;
  resourceId?: string | null;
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

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectModel(AuditLog)
    private readonly auditLogModel: typeof AuditLog,
  ) {}

  /**
   * Create an audit log entry
   * This is an async operation that should not block the main request
   */
  async log(
    params: CreateAuditLogParams,
    transaction?: Transaction,
  ): Promise<void> {
    try {
      const severity = params.severity || this.determineSeverity(params.action);

      await this.auditLogModel.create(
        {
          organizationId: params.organizationId,
          userId: params.userId || null,
          memberId: params.memberId || null,
          action: params.action,
          resourceType: params.resourceType,
          resourceId: params.resourceId || null,
          metadata: params.metadata || {},
          ipAddress: params.ipAddress || null,
          userAgent: params.userAgent || null,
          geolocation: params.geolocation || null,
          severity,
          isSystemAction: params.isSystemAction || false,
        } as AuditLogAttributes,
        { transaction },
      );
    } catch (error) {
      // Log errors but don't throw - audit logging should not break main functionality
      this.logger.error('Failed to create audit log', error.stack, {
        params,
      });
    }
  }

  /**
   * Determine severity based on action type
   */
  private determineSeverity(action: AuditAction): AuditSeverity {
    const criticalActions: AuditAction[] = [
      AuditAction.DELETE,
      AuditAction.UPDATE_PERMISSIONS,
      AuditAction.REMOVE,
    ];
    const warningActions: AuditAction[] = [
      AuditAction.SHARE,
      AuditAction.DOWNLOAD,
      AuditAction.REJECT,
      AuditAction.DELEGATE,
    ];

    if (criticalActions.includes(action)) {
      return 'critical';
    }
    if (warningActions.includes(action)) {
      return 'warning';
    }
    return 'info';
  }

  /**
   * Log a view action
   */
  async logView(
    organizationId: string,
    resourceType: ResourceType,
    resourceId: string,
    memberId: string | null,
    ipAddress: string | null,
    userAgent: string | null,
    transaction?: Transaction,
  ): Promise<void> {
    await this.log(
      {
        organizationId,
        memberId,
        action: AuditAction.VIEW,
        resourceType,
        resourceId,
        ipAddress,
        userAgent,
      },
      transaction,
    );
  }

  /**
   * Log a download action
   */
  async logDownload(
    organizationId: string,
    resourceType: ResourceType,
    resourceId: string,
    memberId: string | null,
    ipAddress: string | null,
    userAgent: string | null,
    transaction?: Transaction,
  ): Promise<void> {
    await this.log(
      {
        organizationId,
        memberId,
        action: AuditAction.DOWNLOAD,
        resourceType,
        resourceId,
        ipAddress,
        userAgent,
      },
      transaction,
    );
  }

  /**
   * Log a create action
   */
  async logCreate(
    organizationId: string,
    resourceType: ResourceType,
    resourceId: string,
    memberId: string | null,
    after: any,
    ipAddress: string | null,
    userAgent: string | null,
    transaction?: Transaction,
  ): Promise<void> {
    await this.log(
      {
        organizationId,
        memberId,
        action: AuditAction.CREATE,
        resourceType,
        resourceId,
        metadata: { after },
        ipAddress,
        userAgent,
      },
      transaction,
    );
  }

  /**
   * Log an update action with before/after states
   */
  async logUpdate(
    organizationId: string,
    resourceType: ResourceType,
    resourceId: string,
    memberId: string | null,
    before: any,
    after: any,
    ipAddress: string | null,
    userAgent: string | null,
    transaction?: Transaction,
  ): Promise<void> {
    await this.log(
      {
        organizationId,
        memberId,
        action: AuditAction.EDIT,
        resourceType,
        resourceId,
        metadata: { before, after },
        ipAddress,
        userAgent,
      },
      transaction,
    );
  }

  /**
   * Log a delete action
   */
  async logDelete(
    organizationId: string,
    resourceType: ResourceType,
    resourceId: string,
    memberId: string | null,
    before: any,
    reason: string | null,
    ipAddress: string | null,
    userAgent: string | null,
    transaction?: Transaction,
  ): Promise<void> {
    await this.log(
      {
        organizationId,
        memberId,
        action: AuditAction.DELETE,
        resourceType,
        resourceId,
        metadata: { before, reason },
        ipAddress,
        userAgent,
      },
      transaction,
    );
  }

  /**
   * Log a permission change action
   */
  async logPermissionChange(
    organizationId: string,
    resourceType: ResourceType,
    resourceId: string,
    memberId: string | null,
    before: any,
    after: any,
    ipAddress: string | null,
    userAgent: string | null,
    transaction?: Transaction,
  ): Promise<void> {
    await this.log(
      {
        organizationId,
        memberId,
        action: AuditAction.UPDATE_PERMISSIONS,
        resourceType,
        resourceId,
        metadata: { before, after },
        ipAddress,
        userAgent,
        severity: 'critical',
      },
      transaction,
    );
  }
}
