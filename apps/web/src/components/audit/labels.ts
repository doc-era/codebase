import type { MessageKey } from "@doc-era/i18n";
import { format, type Locale as DateFnsLocale } from "date-fns";
import type { BadgeTone } from "@/components/de";
import type { Translate } from "@/i18n/translate";
import type {
  AuditAction,
  AuditLog,
  AuditSeverity,
  ResourceType,
  SecurityAlertSeverity,
  SecurityAlertType,
} from "@/types/audit";

/** Typed enum -> catalog key maps; an enum value the web does not know yet falls back to the raw value. */
export const ACTION_LABEL_KEYS: Record<AuditAction, MessageKey> = {
  view: "audit.actions.view",
  download: "audit.actions.download",
  print: "audit.actions.print",
  create: "audit.actions.create",
  upload: "audit.actions.upload",
  edit: "audit.actions.edit",
  move: "audit.actions.move",
  delete: "audit.actions.delete",
  restore: "audit.actions.restore",
  permanent_delete: "audit.actions.permanent_delete",
  share: "audit.actions.share",
  comment: "audit.actions.comment",
  resolve: "audit.actions.resolve",
  accept: "audit.actions.accept",
  assign: "audit.actions.assign",
  link: "audit.actions.link",
  unlink: "audit.actions.unlink",
  unassign: "audit.actions.unassign",
  export: "audit.actions.export",
  search: "audit.actions.search",
  validate: "audit.actions.validate",
  approve: "audit.actions.approve",
  reject: "audit.actions.reject",
  delegate: "audit.actions.delegate",
  cancel: "audit.actions.cancel",
  sign: "audit.actions.sign",
  decline: "audit.actions.decline",
  request_code: "audit.actions.request_code",
  verify_code: "audit.actions.verify_code",
  verify_identity: "audit.actions.verify_identity",
  invite: "audit.actions.invite",
  join: "audit.actions.join",
  remove: "audit.actions.remove",
  update_permissions: "audit.actions.update_permissions",
  access_denied: "audit.actions.access_denied",
  register: "audit.actions.register",
  login: "audit.actions.login",
  login_failed: "audit.actions.login_failed",
  logout: "audit.actions.logout",
  refresh_session: "audit.actions.refresh_session",
  change_password: "audit.actions.change_password",
  request_password_reset: "audit.actions.request_password_reset",
  reset_password: "audit.actions.reset_password",
  confirm_email: "audit.actions.confirm_email",
  activate: "audit.actions.activate",
  set_default: "audit.actions.set_default",
  sync: "audit.actions.sync",
  notify: "audit.actions.notify",
};

export const RESOURCE_LABEL_KEYS: Record<ResourceType, MessageKey> = {
  organization: "audit.resources.organization",
  document: "audit.resources.document",
  document_version: "audit.resources.document_version",
  folder: "audit.resources.folder",
  file: "audit.resources.file",
  trash: "audit.resources.trash",
  comment: "audit.resources.comment",
  document_date: "audit.resources.document_date",
  date_notification: "audit.resources.date_notification",
  suggested_date: "audit.resources.suggested_date",
  document_type: "audit.resources.document_type",
  department: "audit.resources.department",
  user: "audit.resources.user",
  member: "audit.resources.member",
  invitation: "audit.resources.invitation",
  permission_set: "audit.resources.permission_set",
  role: "audit.resources.role",
  policy: "audit.resources.policy",
  customer: "audit.resources.customer",
  customer_field: "audit.resources.customer_field",
  service_flow: "audit.resources.service_flow",
  customer_service: "audit.resources.customer_service",
  approval: "audit.resources.approval",
  signature_request: "audit.resources.signature_request",
  signature_batch: "audit.resources.signature_batch",
  signature_image: "audit.resources.signature_image",
  certificate: "audit.resources.certificate",
  biometric_verification: "audit.resources.biometric_verification",
  notification: "audit.resources.notification",
  subscription: "audit.resources.subscription",
  payment_method: "audit.resources.payment_method",
  product: "audit.resources.product",
  audit_log: "audit.resources.audit_log",
  security_alert: "audit.resources.security_alert",
  compliance_report: "audit.resources.compliance_report",
  session: "audit.resources.session",
  admin: "audit.resources.admin",
};

export const ACTIONS = Object.keys(ACTION_LABEL_KEYS) as AuditAction[];
export const RESOURCE_TYPES = Object.keys(RESOURCE_LABEL_KEYS) as ResourceType[];

export function actionLabel(t: Translate, action: string) {
  const key = (ACTION_LABEL_KEYS as Record<string, MessageKey>)[action];
  return key ? t(key) : action;
}

export function resourceLabel(t: Translate, resourceType: string) {
  const key = (RESOURCE_LABEL_KEYS as Record<string, MessageKey>)[resourceType];
  return key ? t(key) : resourceType;
}

/** The sentence's verb, with `{object}` where the item goes. Search, invite and join have their own sentences. */
const VERB_KEYS: Partial<Record<AuditAction, MessageKey>> = {
  view: "audit.verbs.view",
  download: "audit.verbs.download",
  print: "audit.verbs.print",
  create: "audit.verbs.create",
  upload: "audit.verbs.upload",
  edit: "audit.verbs.edit",
  move: "audit.verbs.move",
  delete: "audit.verbs.delete",
  restore: "audit.verbs.restore",
  permanent_delete: "audit.verbs.permanent_delete",
  share: "audit.verbs.share",
  comment: "audit.verbs.comment",
  resolve: "audit.verbs.resolve",
  accept: "audit.verbs.accept",
  assign: "audit.verbs.assign",
  link: "audit.verbs.link",
  unlink: "audit.verbs.unlink",
  unassign: "audit.verbs.unassign",
  export: "audit.verbs.export",
  validate: "audit.verbs.validate",
  approve: "audit.verbs.approve",
  reject: "audit.verbs.reject",
  delegate: "audit.verbs.delegate",
  cancel: "audit.verbs.cancel",
  sign: "audit.verbs.sign",
  decline: "audit.verbs.decline",
  request_code: "audit.verbs.request_code",
  verify_code: "audit.verbs.verify_code",
  verify_identity: "audit.verbs.verify_identity",
  remove: "audit.verbs.remove",
  update_permissions: "audit.verbs.update_permissions",
  access_denied: "audit.verbs.access_denied",
  register: "audit.verbs.register",
  login: "audit.verbs.login",
  login_failed: "audit.verbs.login_failed",
  logout: "audit.verbs.logout",
  refresh_session: "audit.verbs.refresh_session",
  change_password: "audit.verbs.change_password",
  request_password_reset: "audit.verbs.request_password_reset",
  reset_password: "audit.verbs.reset_password",
  confirm_email: "audit.verbs.confirm_email",
  activate: "audit.verbs.activate",
  set_default: "audit.verbs.set_default",
  sync: "audit.verbs.sync",
  notify: "audit.verbs.notify",
};

/**
 * Portuguese contracts the preposition a verb ends with and the article of the
 * item ("em" + "o documento" = "no documento"); the item's phrase takes that
 * form as an ICU argument. English ignores it.
 */
type NounForm = "none" | "em" | "de" | "a";
const VERB_FORMS: Partial<Record<AuditAction, NounForm>> = {
  comment: "em",
  link: "a",
  unlink: "de",
  verify_code: "de",
  verify_identity: "em",
  update_permissions: "de",
  access_denied: "a",
};

/** "um documento" / "uma versão"... */
const INDEFINITE_KEYS: Record<ResourceType, MessageKey> = {
  organization: "audit.nouns.indefinite.organization",
  document: "audit.nouns.indefinite.document",
  document_version: "audit.nouns.indefinite.document_version",
  folder: "audit.nouns.indefinite.folder",
  file: "audit.nouns.indefinite.file",
  trash: "audit.nouns.indefinite.trash",
  comment: "audit.nouns.indefinite.comment",
  document_date: "audit.nouns.indefinite.document_date",
  date_notification: "audit.nouns.indefinite.date_notification",
  suggested_date: "audit.nouns.indefinite.suggested_date",
  document_type: "audit.nouns.indefinite.document_type",
  department: "audit.nouns.indefinite.department",
  user: "audit.nouns.indefinite.user",
  member: "audit.nouns.indefinite.member",
  invitation: "audit.nouns.indefinite.invitation",
  permission_set: "audit.nouns.indefinite.permission_set",
  role: "audit.nouns.indefinite.role",
  policy: "audit.nouns.indefinite.policy",
  customer: "audit.nouns.indefinite.customer",
  customer_field: "audit.nouns.indefinite.customer_field",
  service_flow: "audit.nouns.indefinite.service_flow",
  customer_service: "audit.nouns.indefinite.customer_service",
  approval: "audit.nouns.indefinite.approval",
  signature_request: "audit.nouns.indefinite.signature_request",
  signature_batch: "audit.nouns.indefinite.signature_batch",
  signature_image: "audit.nouns.indefinite.signature_image",
  certificate: "audit.nouns.indefinite.certificate",
  biometric_verification: "audit.nouns.indefinite.biometric_verification",
  notification: "audit.nouns.indefinite.notification",
  subscription: "audit.nouns.indefinite.subscription",
  payment_method: "audit.nouns.indefinite.payment_method",
  product: "audit.nouns.indefinite.product",
  audit_log: "audit.nouns.indefinite.audit_log",
  security_alert: "audit.nouns.indefinite.security_alert",
  compliance_report: "audit.nouns.indefinite.compliance_report",
  session: "audit.nouns.indefinite.session",
  admin: "audit.nouns.indefinite.admin",
};

/** "o documento" / "a versão"... */
const DEFINITE_KEYS: Record<ResourceType, MessageKey> = {
  organization: "audit.nouns.definite.organization",
  document: "audit.nouns.definite.document",
  document_version: "audit.nouns.definite.document_version",
  folder: "audit.nouns.definite.folder",
  file: "audit.nouns.definite.file",
  trash: "audit.nouns.definite.trash",
  comment: "audit.nouns.definite.comment",
  document_date: "audit.nouns.definite.document_date",
  date_notification: "audit.nouns.definite.date_notification",
  suggested_date: "audit.nouns.definite.suggested_date",
  document_type: "audit.nouns.definite.document_type",
  department: "audit.nouns.definite.department",
  user: "audit.nouns.definite.user",
  member: "audit.nouns.definite.member",
  invitation: "audit.nouns.definite.invitation",
  permission_set: "audit.nouns.definite.permission_set",
  role: "audit.nouns.definite.role",
  policy: "audit.nouns.definite.policy",
  customer: "audit.nouns.definite.customer",
  customer_field: "audit.nouns.definite.customer_field",
  service_flow: "audit.nouns.definite.service_flow",
  customer_service: "audit.nouns.definite.customer_service",
  approval: "audit.nouns.definite.approval",
  signature_request: "audit.nouns.definite.signature_request",
  signature_batch: "audit.nouns.definite.signature_batch",
  signature_image: "audit.nouns.definite.signature_image",
  certificate: "audit.nouns.definite.certificate",
  biometric_verification: "audit.nouns.definite.biometric_verification",
  notification: "audit.nouns.definite.notification",
  subscription: "audit.nouns.definite.subscription",
  payment_method: "audit.nouns.definite.payment_method",
  product: "audit.nouns.definite.product",
  audit_log: "audit.nouns.definite.audit_log",
  security_alert: "audit.nouns.definite.security_alert",
  compliance_report: "audit.nouns.definite.compliance_report",
  session: "audit.nouns.definite.session",
  admin: "audit.nouns.definite.admin",
};

/** Actions that read as a whole sentence on their own. */
const STANDALONE = new Set<AuditAction>([
  "login",
  "login_failed",
  "logout",
  "refresh_session",
  "change_password",
  "request_password_reset",
  "reset_password",
  "confirm_email",
]);

type Describable = Pick<AuditLog, "action" | "resourceType"> & { metadata?: AuditLog["metadata"] };

/** The item's name as recorded, when there is one; a version reads "Version N of <document>". */
export function itemName(t: Translate, log: Describable) {
  const name = log.metadata?.details?.name;
  if (typeof name !== "string" || !name.trim()) return null;
  const number = log.metadata?.details?.versionNumber;
  return typeof number === "number" ? t("audit.itemVersion", { number, name }) : name;
}

/**
 * What happened, as the end of a sentence that starts with who did it:
 * "Ana" + "excluiu o documento “Contrato social”".
 */
export function describeAction(t: Translate, log: Describable) {
  const { action, resourceType } = log;
  if (STANDALONE.has(action)) return t(VERB_KEYS[action]!);
  const name = itemName(t, log);
  if (action === "search") {
    const q = (log.metadata?.details as { query?: { q?: string; query?: string } } | undefined)?.query;
    const term = q?.q ?? q?.query;
    return term ? t("audit.sentence.searchTerm", { term }) : t("audit.sentence.searchAny");
  }
  if (action === "invite") return name ? t("audit.sentence.inviteNamed", { name }) : t("audit.sentence.inviteAny");
  if (action === "join") return t("audit.sentence.join");
  const nounKey = (name ? DEFINITE_KEYS : INDEFINITE_KEYS)[resourceType];
  const form = VERB_FORMS[action] ?? "none";
  const noun = nounKey ? t(nounKey, { form }) : resourceType;
  const object = name ? t("audit.sentence.named", { noun, name }) : noun;
  const verbKey = VERB_KEYS[action];
  return verbKey ? t(verbKey, { object }) : t("audit.sentence.unknownAction", { action, object });
}

/**
 * Day of the month inside a sentence. Portuguese has always shown it padded
 * ("05 de março"); English reads "March 5", not "March 05".
 */
export function dayOfMonth(date: Date, locale: DateFnsLocale) {
  return format(date, locale.code === "pt-BR" ? "dd" : "d", { locale });
}

/** Stable codes the API stores as the reason of automatic entries; older rows hold the Portuguese text itself. */
const SYSTEM_REASON_KEYS = new Map<string, MessageKey>([
  ["system:trashOlderThan30Days", "audit.systemReasons.trashOlderThan30Days"],
  ["system:retainedForSignature", "audit.systemReasons.retainedForSignature"],
]);

export function reasonText(t: Translate, reason: string) {
  const key = SYSTEM_REASON_KEYS.get(reason);
  return key ? t(key) : reason;
}

/** Stable codes the API stores as the actor name of automatic entries. */
const SYSTEM_ACTOR_KEYS = new Map<string, MessageKey>([
  ["system:trashCleanup", "audit.systemActors.trashCleanup"],
  ["system:portalSignedShare", "audit.systemActors.portalSignedShare"],
]);

/** A stored actor name: known codes are translated, any other text (older entries) is shown as is. */
function systemActorText(t: Translate, name: string) {
  const key = SYSTEM_ACTOR_KEYS.get(name);
  return key ? t(key) : name;
}

export function actorName(t: Translate, log: Pick<AuditLog, "memberName" | "isSystemAction"> & { metadata?: AuditLog["metadata"] }) {
  const actor = log.metadata?.actor;
  if (log.memberName) return log.memberName;
  if (actor?.type === "external") return actor.name || actor.email || t("audit.actors.external");
  if (actor?.type === "admin") return t("audit.actors.admin");
  if (actor?.type === "anonymous") return t("audit.actors.anonymous");
  if (log.isSystemAction || actor?.type === "system") return actor?.name ? systemActorText(t, actor.name) : t("audit.actors.system");
  return t("audit.actors.unknown");
}

/** Short tag shown next to people who are not members. */
export function actorTag(t: Translate, log: { metadata?: AuditLog["metadata"] }) {
  switch (log.metadata?.actor?.type) {
    case "external":
      return t("audit.actors.tags.external");
    case "admin":
      return t("audit.actors.tags.admin");
    case "system":
      return t("audit.actors.tags.system");
    default:
      return null;
  }
}

const SEVERITY_KEYS: Record<AuditSeverity, { key: MessageKey; tone: BadgeTone }> = {
  info: { key: "audit.severity.info", tone: "neutral" },
  warning: { key: "audit.severity.warning", tone: "warning" },
  critical: { key: "audit.severity.critical", tone: "danger" },
};

export function severityBadge(t: Translate, severity: string) {
  const entry = (SEVERITY_KEYS as Record<string, { key: MessageKey; tone: BadgeTone } | undefined>)[severity];
  return { label: entry ? t(entry.key) : severity, tone: entry?.tone ?? ("neutral" as BadgeTone) };
}

const ALERT_TYPE_KEYS: Record<SecurityAlertType, MessageKey> = {
  mass_download: "audit.alertTypes.mass_download",
  unusual_access: "audit.alertTypes.unusual_access",
  failed_attempts: "audit.alertTypes.failed_attempts",
  suspicious_location: "audit.alertTypes.suspicious_location",
  privilege_escalation: "audit.alertTypes.privilege_escalation",
};

export function alertTypeLabel(t: Translate, alertType: string) {
  const key = (ALERT_TYPE_KEYS as Record<string, MessageKey>)[alertType];
  return key ? t(key) : alertType;
}

const ALERT_SEVERITY_KEYS: Record<SecurityAlertSeverity, { key: MessageKey; tone: BadgeTone }> = {
  low: { key: "audit.security.severityLevels.low", tone: "neutral" },
  medium: { key: "audit.security.severityLevels.medium", tone: "warning" },
  high: { key: "audit.security.severityLevels.high", tone: "danger" },
};

/** Severity badge of an alert, e.g. "Gravidade alta" / "High severity". */
export function alertSeverityBadge(t: Translate, severity: string) {
  const entry = (ALERT_SEVERITY_KEYS as Record<string, { key: MessageKey; tone: BadgeTone } | undefined>)[severity];
  return {
    label: t("audit.security.severityBadge", { level: entry ? t(entry.key) : severity }),
    tone: entry?.tone ?? ("neutral" as BadgeTone),
  };
}

export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts.length >= 2 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : parts[0].slice(0, 2)).toUpperCase();
}

export function placeOf(geo: AuditLog["geolocation"]) {
  if (!geo) return null;
  return [geo.city, geo.country].filter(Boolean).join(", ") || null;
}

/** `::ffff:192.168.0.1` (IPv4-mapped IPv6, as older logs stored it) -> `192.168.0.1`. */
export function displayIp(ip: string | null | undefined) {
  if (!ip) return ip ?? null;
  return /^::ffff:\d{1,3}(\.\d{1,3}){3}$/i.test(ip) ? ip.slice(7) : ip;
}
