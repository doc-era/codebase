const { randomUUID } = require('node:crypto');

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const now = new Date();

      const permissions = [
        {
          id: randomUUID(),
          name: 'dates.create',
          description: 'Create dates',
          resource: 'dates',
          action: 'create',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'dates.edit',
          description: 'Edit dates',
          resource: 'dates',
          action: 'edit',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'dates.delete',
          description: 'Delete dates',
          resource: 'dates',
          action: 'delete',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'dates.view',
          description: 'View dates',
          resource: 'dates',
          action: 'view',
          created_at: now,
          updated_at: now,
        },
      ];
      await queryInterface.bulkInsert('organization_permissions', permissions, {
        transaction,
      });
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.bulkDelete(
        'organization_permissions',
        {
          name: {
            [Sequelize.Op.in]: [
              'dates.create',
              'dates.edit',
              'dates.delete',
              'dates.view',
            ],
          },
        },
        {
          transaction,
        },
      );
    });
  },
};
