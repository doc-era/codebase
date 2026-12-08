/**
 * The customers.* and service-flows.* permissions were added by
 * 20251119210337-add-customer-permissions and
 * 20251124151525-add-service-flows-permissions, but only to the permission
 * catalog: permission sets that already existed never received them. So the
 * owner of any organization created before those migrations gets 403 on
 * Clientes even with the Gestão de Clientes module active.
 *
 * New organizations give Proprietário every permission and Administrador every
 * permission except billing.manage (InitializeOrganizationPermissionSetsUseCase).
 * This grants the missing customer/service-flow permissions to the existing
 * default sets so they match. Custom sets are left alone. Idempotent.
 */
const DEFAULT_SET_NAMES = ['Proprietário', 'Administrador', 'Owner', 'Admin'];
const RESOURCES = ['customers', 'service-flows'];

module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.query(
      `
      INSERT INTO organization_permission_set_permissions
        (id, permission_set_id, permission_id, created_at, updated_at)
      SELECT uuid_generate_v4(), s.id, p.id, NOW(), NOW()
      FROM organization_permission_sets s
      CROSS JOIN organization_permissions p
      WHERE s.name IN (:setNames)
        AND s.deleted_at IS NULL
        AND p.resource IN (:resources)
        AND NOT EXISTS (
          SELECT 1
          FROM organization_permission_set_permissions sp
          WHERE sp.permission_set_id = s.id
            AND sp.permission_id = p.id
        )
      `,
      { replacements: { setNames: DEFAULT_SET_NAMES, resources: RESOURCES } },
    );
  },

  // Not reversible: after this runs there is no way to tell grants it added
  // from ones an admin made by hand.
  down: async () => {},
};
