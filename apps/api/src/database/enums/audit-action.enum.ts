/**
 * Everything the audit log can record. Values are stored as text
 * (audit_logs.action is VARCHAR(50)), so adding one needs no migration.
 */
export enum AuditAction {
  // Content
  VIEW = 'view',
  DOWNLOAD = 'download',
  PRINT = 'print',
  CREATE = 'create',
  UPLOAD = 'upload',
  EDIT = 'edit',
  MOVE = 'move',
  DELETE = 'delete',
  RESTORE = 'restore',
  PERMANENT_DELETE = 'permanent_delete',
  SHARE = 'share',
  COMMENT = 'comment',
  RESOLVE = 'resolve',
  ACCEPT = 'accept',
  ASSIGN = 'assign',
  UNASSIGN = 'unassign',
  EXPORT = 'export',
  SEARCH = 'search',
  VALIDATE = 'validate',
  // Approvals and signatures
  APPROVE = 'approve',
  REJECT = 'reject',
  DELEGATE = 'delegate',
  CANCEL = 'cancel',
  SIGN = 'sign',
  DECLINE = 'decline',
  REQUEST_CODE = 'request_code',
  VERIFY_CODE = 'verify_code',
  VERIFY_IDENTITY = 'verify_identity',
  // People and access
  INVITE = 'invite',
  JOIN = 'join',
  REMOVE = 'remove',
  LINK = 'link',
  UNLINK = 'unlink',
  UPDATE_PERMISSIONS = 'update_permissions',
  ACCESS_DENIED = 'access_denied',
  // Account
  REGISTER = 'register',
  LOGIN = 'login',
  LOGIN_FAILED = 'login_failed',
  LOGOUT = 'logout',
  REFRESH_SESSION = 'refresh_session',
  CHANGE_PASSWORD = 'change_password',
  REQUEST_PASSWORD_RESET = 'request_password_reset',
  RESET_PASSWORD = 'reset_password',
  CONFIRM_EMAIL = 'confirm_email',
  // Billing
  ACTIVATE = 'activate',
  SET_DEFAULT = 'set_default',
  SYNC = 'sync',
  // System
  NOTIFY = 'notify',
}
