import { AuditAction } from '../../src/database/enums/audit-action.enum';
import AuditLog, {
  AuditLogAttributes,
} from '../../src/database/models/audit-log.model';

export const buildAuditLog = ({
  data,
}: {
  data: Partial<AuditLogAttributes> & { organizationId: string };
}) => {
  return AuditLog.build({
    id: data.id,
    organizationId: data.organizationId,
    userId: data.userId ?? null,
    memberId: data.memberId ?? null,
    action: data.action || AuditAction.VIEW,
    resourceType: data.resourceType || 'document',
    resourceId: data.resourceId ?? null,
    metadata: data.metadata || {},
    ipAddress: data.ipAddress ?? null,
    userAgent: data.userAgent ?? null,
    geolocation: data.geolocation ?? null,
    severity: data.severity || 'info',
    isSystemAction: data.isSystemAction ?? false,
    createdAt: data.createdAt || new Date(),
  });
};

export const createAuditLog = async ({
  data,
}: {
  data: Partial<AuditLogAttributes> & { organizationId: string };
}): Promise<AuditLog> => {
  return await buildAuditLog({ data }).save();
};
