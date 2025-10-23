const { randomUUID } = require('node:crypto');

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const now = new Date();

      // Add organizations.view permission
      const organizationsPermission = {
        id: randomUUID(),
        name: 'organizations.view',
        description: 'View organizations',
        resource: 'organizations',
        action: 'view',
        created_at: now,
        updated_at: now,
      };

      // Insert the permission
      await queryInterface.bulkInsert(
        'admin_permissions',
        [organizationsPermission],
        { transaction },
      );

      // Get the Super Admin permission set ID
      const [superAdminSet] = await queryInterface.sequelize.query(
        "SELECT id FROM admin_permission_sets WHERE name = 'Super Admin'",
        { transaction, type: Sequelize.QueryTypes.SELECT },
      );

      if (superAdminSet) {
        // Add the permission to Super Admin set
        await queryInterface.bulkInsert(
          'admin_permission_sets_permissions',
          [
            {
              id: randomUUID(),
              permission_set_id: superAdminSet.id,
              permission_id: organizationsPermission.id,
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
      // Remove permission from all permission sets
      await queryInterface.bulkDelete(
        'admin_permission_sets_permissions',
        {
          permission_id: await queryInterface.sequelize
            .query(
              "SELECT id FROM admin_permissions WHERE name = 'organizations.view'",
              { transaction, type: Sequelize.QueryTypes.SELECT },
            )
            .then((result) => result[0]?.id),
        },
        { transaction },
      );

      // Remove the permission
      await queryInterface.bulkDelete(
        'admin_permissions',
        { name: 'organizations.view' },
        { transaction },
      );
    });
  },
};
