const { randomUUID } = require('node:crypto');

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const now = new Date();

      // Create subscriptions.manage permission
      const permissionId = randomUUID();
      await queryInterface.bulkInsert(
        'admin_permissions',
        [
          {
            id: permissionId,
            name: 'subscriptions.manage',
            description: 'Manage subscriptions and payments',
            resource: 'subscriptions',
            action: 'manage',
            created_at: now,
            updated_at: now,
          },
        ],
        { transaction },
      );

      // Get Super Admin permission set ID
      const [superAdminSet] = await queryInterface.sequelize.query(
        `SELECT id FROM admin_permission_sets WHERE name = 'Super Admin' LIMIT 1`,
        { transaction, type: Sequelize.QueryTypes.SELECT },
      );

      if (superAdminSet) {
        // Associate permission with Super Admin set
        await queryInterface.bulkInsert(
          'admin_permission_sets_permissions',
          [
            {
              id: randomUUID(),
              permission_set_id: superAdminSet.id,
              permission_id: permissionId,
              created_at: now,
            },
          ],
          { transaction },
        );
      }
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Get permission ID
      const [permission] = await queryInterface.sequelize.query(
        `SELECT id FROM admin_permissions WHERE name = 'subscriptions.manage' LIMIT 1`,
        { transaction, type: Sequelize.QueryTypes.SELECT },
      );

      if (permission) {
        // Delete associations
        await queryInterface.bulkDelete(
          'admin_permission_sets_permissions',
          { permission_id: permission.id },
          { transaction },
        );

        // Delete permission
        await queryInterface.bulkDelete(
          'admin_permissions',
          { id: permission.id },
          { transaction },
        );
      }
    });
  },
};
