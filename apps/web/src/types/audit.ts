export type AuditAction =
  | "view"
  | "download"
  | "print"
  | "edit"
  | "delete"
  | "create"
  | "share"
  | "approve"
  | "reject"
  | "delegate"
  | "comment"
  | "restore"
  | "update_permissions"
  | "invite"
  | "remove";

export type ResourceType =
  | "document"
  | "folder"
  | "user"
  | "member"
  | "policy"
  | "approval"
  | "comment"
  | "department"
  | "permission_set";

export type AuditSeverity = "info" | "warning" | "critical";

export type SecurityAlertType =
  | "mass_download"
  | "unusual_access"
  | "failed_attempts"
  | "suspicious_location"
  | "privilege_escalation";

export type SecurityAlertSeverity = "low" | "medium" | "high";

export interface AuditLog {
  id: string;
  organizationId: string;
  userId: string | null;
  memberId: string | null;
  memberName: string | null;
  action: AuditAction;
  resourceType: ResourceType;
  resourceId: string | null;
  metadata: {
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
    reason?: string;
    details?: Record<string, unknown>;
  };
  ipAddress: string | null;
  userAgent: string | null;
  geolocation: {
    country?: string;
    city?: string;
    lat?: number;
    lon?: number;
  } | null;
  severity: AuditSeverity;
  isSystemAction: boolean;
  createdAt: string;
}

export interface SecurityAlert {
  id: string;
  organizationId: string;
  userId: string | null;
  memberId: string | null;
  memberName: string | null;
  alertType: SecurityAlertType;
  description: string;
  severity: SecurityAlertSeverity;
  metadata: {
    count?: number;
    threshold?: number;
    timeWindow?: string;
    ipAddresses?: string[];
    locations?: string[];
    resourceIds?: string[];
    details?: Record<string, unknown>;
  };
  resolvedAt: string | null;
  resolvedByMemberId: string | null;
  resolvedByName: string | null;
  resolutionNotes: string | null;
  createdAt: string;
}

export interface AuditLogsResponse {
  logs: AuditLog[];
  total: number;
  hasMore: boolean;
}

export interface SecurityAlertsResponse {
  alerts: SecurityAlert[];
  total: number;
  hasMore: boolean;
}

export interface AuditLogFilters {
  dateFrom?: Date;
  dateTo?: Date;
  action?: AuditAction;
  resourceType?: ResourceType;
  memberId?: string;
  severity?: AuditSeverity;
  limit?: number;
  offset?: number;
}

export interface SecurityAlertFilters {
  alertType?: SecurityAlertType;
  severity?: SecurityAlertSeverity;
  resolved?: boolean;
  limit?: number;
  offset?: number;
}

