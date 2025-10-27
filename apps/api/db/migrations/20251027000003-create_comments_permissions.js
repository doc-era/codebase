const { randomUUID } = require('node:crypto');

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const now = new Date();

      const permissions = [
        {
          id: randomUUID(),
          name: 'comments.create',
          description: 'Create comments on documents',
          resource: 'comments',
          action: 'create',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'comments.view',
          description: 'View comments on documents',
          resource: 'comments',
          action: 'view',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'comments.update',
          description: 'Update comments on documents',
          resource: 'comments',
          action: 'update',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'comments.delete',
          description: 'Delete comments on documents',
          resource: 'comments',
          action: 'delete',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'comments.resolve',
          description: 'Resolve comments on documents',
          resource: 'comments',
          action: 'resolve',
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
              'comments.create',
              'comments.view',
              'comments.update',
              'comments.delete',
              'comments.resolve',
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
