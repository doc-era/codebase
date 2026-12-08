import type { BadgeTone } from "@/components/de";
import type {
  AuditAction,
  AuditLog,
  AuditSeverity,
  ResourceType,
  SecurityAlertSeverity,
  SecurityAlertType,
} from "@/types/audit";

export const ACTION_LABELS: Record<AuditAction, string> = {
  view: "Abrir",
  download: "Baixar",
  print: "Imprimir",
  create: "Criar",
  upload: "Enviar arquivo",
  edit: "Editar",
  move: "Mover",
  delete: "Excluir",
  restore: "Restaurar",
  permanent_delete: "Apagar de vez",
  share: "Compartilhar",
  comment: "Comentar",
  resolve: "Resolver",
  accept: "Aceitar",
  assign: "Atribuir",
  link: "Vincular",
  unlink: "Desvincular",
  unassign: "Retirar",
  export: "Exportar",
  search: "Buscar",
  validate: "Validar",
  approve: "Aprovar",
  reject: "Rejeitar",
  delegate: "Delegar",
  cancel: "Cancelar",
  sign: "Assinar",
  decline: "Recusar assinatura",
  request_code: "Pedir código",
  verify_code: "Confirmar código",
  verify_identity: "Confirmar identidade",
  invite: "Convidar",
  join: "Entrar na organização",
  remove: "Remover",
  update_permissions: "Alterar permissões",
  access_denied: "Acesso negado",
  register: "Criar conta",
  login: "Entrar",
  login_failed: "Falha ao entrar",
  logout: "Sair",
  refresh_session: "Renovar sessão",
  change_password: "Trocar senha",
  request_password_reset: "Pedir nova senha",
  reset_password: "Redefinir senha",
  confirm_email: "Confirmar e-mail",
  activate: "Ativar",
  set_default: "Definir como padrão",
  sync: "Sincronizar",
  notify: "Notificar",
};

/** [indefinite, definite] noun phrases, e.g. ["um documento", "o documento"]. */
const NOUNS: Record<ResourceType, [string, string]> = {
  organization: ["a organização", "a organização"],
  document: ["um documento", "o documento"],
  document_version: ["uma versão", "a versão"],
  folder: ["uma pasta", "a pasta"],
  file: ["um arquivo", "o arquivo"],
  trash: ["um item da lixeira", "o item"],
  comment: ["um comentário", "o comentário"],
  document_date: ["uma data importante", "a data"],
  date_notification: ["um lembrete", "o lembrete"],
  suggested_date: ["uma data sugerida", "a data sugerida"],
  document_type: ["um tipo de documento", "o tipo"],
  department: ["um departamento", "o departamento"],
  user: ["uma conta", "a conta"],
  member: ["um membro", "o membro"],
  invitation: ["um convite", "o convite para"],
  permission_set: ["um conjunto de permissões", "o conjunto de permissões"],
  role: ["um cargo", "o cargo"],
  policy: ["um fluxo de aprovação", "o fluxo"],
  customer: ["um cliente", "o cliente"],
  customer_field: ["um campo de cliente", "o campo"],
  service_flow: ["um modelo de serviço", "o modelo de serviço"],
  customer_service: ["um serviço de cliente", "o serviço"],
  approval: ["uma aprovação", "a aprovação"],
  signature_request: ["uma solicitação de assinatura", "a solicitação de assinatura"],
  signature_batch: ["um lote de assinaturas", "o lote"],
  signature_image: ["uma assinatura", "a assinatura"],
  certificate: ["um certificado digital", "o certificado"],
  biometric_verification: ["uma verificação de identidade", "a verificação de identidade"],
  notification: ["uma notificação", "a notificação"],
  subscription: ["o plano", "o plano"],
  payment_method: ["uma forma de pagamento", "a forma de pagamento"],
  product: ["um módulo do plano", "o módulo"],
  audit_log: ["o registro de auditoria", "o registro de auditoria"],
  security_alert: ["um alerta de segurança", "o alerta"],
  compliance_report: ["um relatório de conformidade", "o relatório"],
  session: ["uma sessão", "a sessão"],
  admin: ["um administrador", "o administrador"],
};

export const RESOURCE_LABELS: Record<ResourceType, string> = Object.fromEntries(
  Object.entries(NOUNS).map(([k, [indef]]) => [k, indef.replace(/^(um|uma|o|a) /, "").replace(/^./, (c) => c.toUpperCase())])
) as Record<ResourceType, string>;

const VERBS: Record<AuditAction, string> = {
  view: "abriu",
  download: "baixou",
  print: "imprimiu",
  create: "criou",
  upload: "enviou",
  edit: "editou",
  move: "moveu",
  delete: "excluiu",
  restore: "restaurou",
  permanent_delete: "apagou de vez",
  share: "compartilhou",
  comment: "comentou em",
  resolve: "resolveu",
  accept: "aceitou",
  assign: "atribuiu",
  link: "vinculou um documento a",
  unlink: "desvinculou um documento de",
  unassign: "retirou",
  export: "exportou",
  search: "buscou em",
  validate: "validou",
  approve: "aprovou",
  reject: "rejeitou",
  delegate: "delegou",
  cancel: "cancelou",
  sign: "assinou",
  decline: "recusou",
  request_code: "pediu um código para",
  verify_code: "confirmou o código de",
  verify_identity: "confirmou a identidade em",
  invite: "convidou",
  join: "entrou como",
  remove: "removeu",
  update_permissions: "alterou as permissões de",
  access_denied: "teve o acesso negado a",
  register: "criou",
  login: "entrou no sistema",
  login_failed: "não conseguiu entrar no sistema",
  logout: "saiu do sistema",
  refresh_session: "renovou a sessão",
  change_password: "trocou a senha",
  request_password_reset: "pediu para redefinir a senha",
  reset_password: "redefiniu a senha",
  confirm_email: "confirmou o e-mail",
  activate: "ativou",
  set_default: "definiu como padrão",
  sync: "sincronizou",
  notify: "enviou",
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

/** The item's name as recorded, when there is one. */
export function itemName(log: Describable) {
  const name = log.metadata?.details?.name;
  return typeof name === "string" && name.trim() ? name : null;
}

/**
 * What happened, as the end of a sentence that starts with who did it:
 * "Ana" + "excluiu o documento “Contrato social”".
 */
export function describeAction(log: Describable) {
  const { action, resourceType } = log;
  const verb = VERBS[action] ?? action;
  if (STANDALONE.has(action)) return verb;
  const [indefinite, definite] = NOUNS[resourceType] ?? [resourceType, resourceType];
  const name = itemName(log);
  if (action === "search") {
    const q = (log.metadata?.details as { query?: { q?: string; query?: string } } | undefined)?.query;
    const term = q?.q ?? q?.query;
    return term ? `buscou por “${term}”` : "fez uma busca nos documentos";
  }
  if (action === "invite") return name ? `convidou ${name}` : "enviou um convite";
  if (action === "join") return "entrou na organização";
  return name ? joinWords(verb, `${definite} “${name}”`) : joinWords(verb, indefinite);
}

/** Portuguese contractions: "em o" → "no", "de a" → "da", "a o" → "ao"… */
function joinWords(verb: string, phrase: string) {
  const m = /^(.*) (em|de|a)$/.exec(verb);
  const art = /^(o|a|os|as) /.exec(phrase);
  if (!m || !art) return `${verb} ${phrase}`;
  const [, head, prep] = m;
  const rest = phrase.slice(art[0].length);
  const table: Record<string, Record<string, string>> = {
    em: { o: "no", a: "na", os: "nos", as: "nas" },
    de: { o: "do", a: "da", os: "dos", as: "das" },
    a: { o: "ao", a: "à", os: "aos", as: "às" },
  };
  return `${head} ${table[prep][art[1]]} ${rest}`;
}

export function actorName(log: Pick<AuditLog, "memberName" | "isSystemAction"> & { metadata?: AuditLog["metadata"] }) {
  const actor = log.metadata?.actor;
  if (log.memberName) return log.memberName;
  if (actor?.type === "external") return actor.name || actor.email || "Assinante externo";
  if (actor?.type === "admin") return "Equipe Doc Era";
  if (actor?.type === "anonymous") return "Visitante";
  if (log.isSystemAction || actor?.type === "system") return actor?.name || "Sistema";
  return "Alguém sem cadastro";
}

/** Short tag shown next to people who are not members. */
export function actorTag(log: { metadata?: AuditLog["metadata"] }) {
  switch (log.metadata?.actor?.type) {
    case "external":
      return "externo";
    case "admin":
      return "suporte";
    case "system":
      return "automático";
    default:
      return null;
  }
}

export const SEVERITY: Record<AuditSeverity, { label: string; tone: BadgeTone }> = {
  info: { label: "Informativo", tone: "neutral" },
  warning: { label: "Atenção", tone: "warning" },
  critical: { label: "Crítico", tone: "danger" },
};

export const ALERT_TYPE_LABELS: Record<SecurityAlertType, string> = {
  mass_download: "Muitos downloads em pouco tempo",
  unusual_access: "Acesso fora do padrão",
  failed_attempts: "Tentativas de acesso negadas",
  suspicious_location: "Acesso de local incomum",
  privilege_escalation: "Aumento de permissões",
};

export const ALERT_SEVERITY: Record<SecurityAlertSeverity, { label: string; tone: BadgeTone }> = {
  low: { label: "Baixa", tone: "neutral" },
  medium: { label: "Média", tone: "warning" },
  high: { label: "Alta", tone: "danger" },
};

export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts.length >= 2 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : parts[0].slice(0, 2)).toUpperCase();
}

export function placeOf(geo: AuditLog["geolocation"]) {
  if (!geo) return null;
  return [geo.city, geo.country].filter(Boolean).join(", ") || null;
}

/** `::ffff:192.168.0.1` (IPv4-mapped IPv6, as older logs stored it) → `192.168.0.1`. */
export function displayIp(ip: string | null | undefined) {
  if (!ip) return ip ?? null;
  return /^::ffff:\d{1,3}(\.\d{1,3}){3}$/i.test(ip) ? ip.slice(7) : ip;
}
