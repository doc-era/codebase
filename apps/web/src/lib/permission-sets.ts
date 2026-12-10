import { useCallback } from "react";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";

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
