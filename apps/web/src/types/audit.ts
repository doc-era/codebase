/** Kept in sync with apps/api/src/database/enums/audit-action.enum.ts */
export type AuditAction =
  | "view"
  | "download"
  | "print"
  | "create"
  | "upload"
  | "edit"
  | "move"
  | "delete"
  | "restore"
  | "permanent_delete"
  | "share"
  | "comment"
  | "resolve"
  | "accept"
  | "assign"
  | "link"
  | "unlink"
  | "unassign"
  | "export"
  | "search"
  | "validate"
  | "approve"
  | "reject"
  | "delegate"
  | "cancel"
  | "sign"
  | "decline"
  | "request_code"
  | "verify_code"
  | "verify_identity"
  | "invite"
  | "join"
  | "remove"
  | "update_permissions"
  | "access_denied"
  | "register"
  | "login"
  | "login_failed"
  | "logout"
  | "refresh_session"
  | "change_password"
  | "request_password_reset"
  | "reset_password"
  | "confirm_email"
  | "activate"
  | "set_default"
  | "sync"
  | "notify";

/** Kept in sync with apps/api/src/database/enums/audit-resource-type.enum.ts */
export type ResourceType =
  | "organization"
  | "document"
  | "document_version"
  | "folder"
  | "file"
  | "trash"
  | "comment"
  | "document_date"
  | "date_notification"
  | "suggested_date"
  | "document_type"
  | "department"
  | "user"
  | "member"
  | "invitation"
  | "permission_set"
  | "role"
  | "policy"
  | "approval"
  | "customer"
  | "customer_field"
  | "service_flow"
  | "customer_service"
  | "signature_request"
  | "signature_batch"
  | "signature_image"
  | "certificate"
  | "biometric_verification"
  | "notification"
  | "subscription"
  | "payment_method"
  | "product"
  | "audit_log"
  | "security_alert"
  | "compliance_report"
  | "session"
  | "admin";

export type AuditSeverity = "info" | "warning" | "critical";

export type SecurityAlertType =
  | "mass_download"
  | "unusual_access"
  | "failed_attempts"
  | "suspicious_location"
  | "privilege_escalation";

export type SecurityAlertSeverity = "low" | "medium" | "high";

/** Who acted when it was not a signed-in member (external signer, system…). */
export interface AuditActor {
  type: "user" | "admin" | "external" | "anonymous" | "system";
  id?: string | null;
  name?: string | null;
  email?: string | null;
}

export interface AuditLog {
  id: string;
  organizationId: string | null;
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
    /**
     * `name` is the item's name at the time of the event; for a version it is
     * the document's name and `versionNumber` is the version.
     */
    details?: Record<string, unknown> & { name?: string; versionNumber?: number };
    actor?: AuditActor;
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
  /** Text stored when the alert was raised (Portuguese). */
  description: string;
  /**
   * `audit.alerts.*` catalog key + ICU params the description was rendered
   * from; absent on alerts raised before keys existed (show `description`).
   */
  descriptionKey?: string | null;
  descriptionParams?: Record<string, string | number> | null;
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

