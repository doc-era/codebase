/**
 * Permission sets every organization gets on creation. They can be edited but
 * not deleted or renamed (enforced by the API too). The English names belong to
 * organizations created before the sets were renamed to Portuguese.
 */
const DEFAULT_PERMISSION_SET_NAMES = ["Proprietário", "Administrador", "Visualizador", "Editor", "Owner", "Admin", "Member"];

export const isDefaultPermissionSet = (name: string) => DEFAULT_PERMISSION_SET_NAMES.includes(name);
