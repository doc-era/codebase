const { randomUUID } = require('node:crypto');

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const now = new Date();

      const permissions = [
        {
          id: randomUUID(),
          name: 'customers.create',
          description: 'Criar clientes',
          resource: 'customers',
          action: 'create',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'customers.read',
          description: 'Visualizar clientes',
          resource: 'customers',
          action: 'read',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'customers.update',
          description: 'Atualizar clientes',
          resource: 'customers',
          action: 'update',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'customers.delete',
          description: 'Deletar clientes',
          resource: 'customers',
          action: 'delete',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'customers.manage_fields',
          description: 'Gerenciar campos dinâmicos de clientes',
          resource: 'customers',
          action: 'manage_fields',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'customers.link_documents',
          description: 'Vincular documentos a clientes',
          resource: 'customers',
          action: 'link_documents',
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
              'customers.create',
              'customers.read',
              'customers.update',
              'customers.delete',
              'customers.manage_fields',
              'customers.link_documents',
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
