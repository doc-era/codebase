const { randomUUID } = require('node:crypto');

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const now = new Date();

      const permissions = [
        {
          id: randomUUID(),
          name: 'documents.create',
          description: 'Create documents',
          resource: 'documents',
          action: 'create',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'documents.edit',
          description: 'Edit documents',
          resource: 'documents',
          action: 'edit',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'documents.delete',
          description: 'Delete documents',
          resource: 'documents',
          action: 'delete',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'documents.view',
          description: 'View documents',
          resource: 'documents',
          action: 'view',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'documents.download',
          description: 'Download documents',
          resource: 'documents',
          action: 'download',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'folders.create',
          description: 'Create folders',
          resource: 'folders',
          action: 'create',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'folders.edit',
          description: 'Edit folders',
          resource: 'folders',
          action: 'edit',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'folders.delete',
          description: 'Delete folders',
          resource: 'folders',
          action: 'delete',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'folders.view',
          description: 'View folders',
          resource: 'folders',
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
              'documents.create',
              'documents.edit',
              'documents.delete',
              'documents.view',
              'documents.download',

              'folders.view',
              'folders.create',
              'folders.edit',
              'folders.delete',
              'folders.view',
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
