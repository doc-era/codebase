/**
 * Names of the permission sets every organization gets on creation
 * (see InitializeOrganizationPermissionSetsUseCase). They can be edited but
 * not deleted or renamed. The English names are kept for organizations created
 * before the sets were renamed to Portuguese.
 */
export const DEFAULT_PERMISSION_SET_NAMES: readonly string[] = [
  'Proprietário',
  'Administrador',
  'Visualizador',
  'Editor',
  'Owner',
  'Admin',
  'Member',
];

export const isDefaultPermissionSetName = (name: string): boolean =>
  DEFAULT_PERMISSION_SET_NAMES.includes(name);
