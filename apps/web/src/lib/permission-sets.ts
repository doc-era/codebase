import { useCallback } from "react";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import ptPermissionSets from "@doc-era/i18n/messages/pt-BR/permissionSets.json";

/**
 * Permission sets every organization gets on creation. They can be edited but
 * not deleted or renamed (enforced by the API too). The English names belong to
 * organizations created before the sets were renamed to Portuguese.
 */
const DEFAULT_PERMISSION_SET_NAMES = ["Proprietário", "Administrador", "Visualizador", "Editor", "Owner", "Admin", "Member"];

export const isDefaultPermissionSet = (name: string) => DEFAULT_PERMISSION_SET_NAMES.includes(name);

/** `systemKey` of the default sets (not unique per organization). */
export type PermissionSetSystemKey = "owner" | "admin" | "viewer" | "editor" | "member";

/** Catalog key of each default set's name, shown in the viewer's language. */
export const permissionSetLabels: Record<PermissionSetSystemKey, MessageKey> = {
  owner: "permissionSets.owner",
  admin: "permissionSets.admin",
  viewer: "permissionSets.viewer",
  editor: "permissionSets.editor",
  member: "permissionSets.member",
};

type NamedPermissionSet = { name: string; systemKey?: PermissionSetSystemKey | null };

/** Display name of a permission set: translated for default sets, else its own name. */
export function usePermissionSetName() {
  const t = useTranslations();
  return useCallback(
    (set: NamedPermissionSet) =>
      set.systemKey && set.systemKey in permissionSetLabels
        ? t(permissionSetLabels[set.systemKey])
        : set.name,
    [t]
  );
}

/** Catalog key of each default set's seeded description (the legacy "member" set has none). */
const permissionSetDescriptionLabels: Partial<Record<PermissionSetSystemKey, MessageKey>> = {
  owner: "permissionSets.descriptions.owner",
  admin: "permissionSets.descriptions.admin",
  viewer: "permissionSets.descriptions.viewer",
  editor: "permissionSets.descriptions.editor",
};

/** The Portuguese text the default sets were seeded with: a different stored text was edited by the organization. */
const seededSetDescriptions: Partial<Record<PermissionSetSystemKey, string>> = ptPermissionSets.descriptions;

type DescribedPermissionSet = { description: string; systemKey?: PermissionSetSystemKey | null };

/**
 * Description of a permission set in the viewer's language. Only the seeded text of
 * the default sets is translated; a description the organization edited is shown as stored.
 */
export function usePermissionSetDescription() {
  const t = useTranslations();
  return useCallback(
    (set: DescribedPermissionSet) => {
      const key = set.systemKey ? permissionSetDescriptionLabels[set.systemKey] : undefined;
      if (!set.systemKey || !key || set.description !== seededSetDescriptions[set.systemKey]) return set.description;
      return t(key);
    },
    [t]
  );
}

/** Catalog key of each permission's description, keyed by the permission's `name` (stored in Portuguese in the DB). */
const permissionDescriptionKeys = {
  "audit.export": "org.permissions.descriptions.audit_export",
  "audit.security_alerts.resolve": "org.permissions.descriptions.audit_security_alerts_resolve",
  "audit.security_alerts.view": "org.permissions.descriptions.audit_security_alerts_view",
  "audit.view": "org.permissions.descriptions.audit_view",
  "billing.manage": "org.permissions.descriptions.billing_manage",
  "billing.view": "org.permissions.descriptions.billing_view",
  "comments.create": "org.permissions.descriptions.comments_create",
  "comments.delete": "org.permissions.descriptions.comments_delete",
  "comments.resolve": "org.permissions.descriptions.comments_resolve",
  "comments.update": "org.permissions.descriptions.comments_update",
  "comments.view": "org.permissions.descriptions.comments_view",
  "customers.create": "org.permissions.descriptions.customers_create",
  "customers.delete": "org.permissions.descriptions.customers_delete",
  "customers.link_documents": "org.permissions.descriptions.customers_link_documents",
  "customers.manage_fields": "org.permissions.descriptions.customers_manage_fields",
  "customers.portal_manage": "org.permissions.descriptions.customers_portal_manage",
  "customers.portal_share": "org.permissions.descriptions.customers_portal_share",
  "customers.read": "org.permissions.descriptions.customers_read",
  "customers.update": "org.permissions.descriptions.customers_update",
  "dates.create": "org.permissions.descriptions.dates_create",
  "dates.delete": "org.permissions.descriptions.dates_delete",
  "dates.edit": "org.permissions.descriptions.dates_edit",
  "dates.view": "org.permissions.descriptions.dates_view",
  "departments.manage": "org.permissions.descriptions.departments_manage",
  "documents.create": "org.permissions.descriptions.documents_create",
  "documents.delete": "org.permissions.descriptions.documents_delete",
  "documents.download": "org.permissions.descriptions.documents_download",
  "documents.edit": "org.permissions.descriptions.documents_edit",
  "documents.view": "org.permissions.descriptions.documents_view",
  "document_signer.cancel": "org.permissions.descriptions.document_signer_cancel",
  "document_signer.create_request": "org.permissions.descriptions.document_signer_create_request",
  "document_signer.sign": "org.permissions.descriptions.document_signer_sign",
  "document_signer.view": "org.permissions.descriptions.document_signer_view",
  "document-types.create": "org.permissions.descriptions.document-types_create",
  "document-types.delete": "org.permissions.descriptions.document-types_delete",
  "document-types.read": "org.permissions.descriptions.document-types_read",
  "document-types.update": "org.permissions.descriptions.document-types_update",
  "folders.create": "org.permissions.descriptions.folders_create",
  "folders.delete": "org.permissions.descriptions.folders_delete",
  "folders.edit": "org.permissions.descriptions.folders_edit",
  "folders.view": "org.permissions.descriptions.folders_view",
  "members.edit": "org.permissions.descriptions.members_edit",
  "members.invite": "org.permissions.descriptions.members_invite",
  "members.remove": "org.permissions.descriptions.members_remove",
  "members.view": "org.permissions.descriptions.members_view",
  "permissions.manage": "org.permissions.descriptions.permissions_manage",
  "roles.assign": "org.permissions.descriptions.roles_assign",
  "roles.create": "org.permissions.descriptions.roles_create",
  "roles.delete": "org.permissions.descriptions.roles_delete",
  "roles.read": "org.permissions.descriptions.roles_read",
  "roles.update": "org.permissions.descriptions.roles_update",
  "service-flows.create": "org.permissions.descriptions.service-flows_create",
  "service-flows.delete": "org.permissions.descriptions.service-flows_delete",
  "service-flows.read": "org.permissions.descriptions.service-flows_read",
  "service-flows.update": "org.permissions.descriptions.service-flows_update",
  "settings.edit": "org.permissions.descriptions.settings_edit",
  "settings.view": "org.permissions.descriptions.settings_view",
  "workflows.create": "org.permissions.descriptions.workflows_create",
  "workflows.delete": "org.permissions.descriptions.workflows_delete",
  "workflows.read": "org.permissions.descriptions.workflows_read",
  "workflows.update": "org.permissions.descriptions.workflows_update",
} as const satisfies Record<string, MessageKey>;

/** Description of a permission in the viewer's language; unknown names keep the stored text. */
export function usePermissionDescription() {
  const t = useTranslations();
  return useCallback(
    (permission: { name: string; description: string }) => {
      if (!Object.hasOwn(permissionDescriptionKeys, permission.name)) return permission.description;
      return t((permissionDescriptionKeys as Record<string, MessageKey>)[permission.name]);
    },
    [t]
  );
}
