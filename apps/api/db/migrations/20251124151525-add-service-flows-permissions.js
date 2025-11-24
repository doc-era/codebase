const { randomUUID } = require('node:crypto');

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const now = new Date();

      const permissions = [
        {
          id: randomUUID(),
          name: 'service-flows.read',
          description: 'Visualizar fluxos de serviços',
          resource: 'service-flows',
          action: 'read',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'service-flows.create',
          description: 'Criar fluxos de serviços',
          resource: 'service-flows',
          action: 'create',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'service-flows.update',
          description: 'Atualizar fluxos de serviços',
          resource: 'service-flows',
          action: 'update',
          created_at: now,
          updated_at: now,
        },
        {
          id: randomUUID(),
          name: 'service-flows.delete',
          description: 'Deletar fluxos de serviços',
          resource: 'service-flows',
          action: 'delete',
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
              'service-flows.read',
              'service-flows.create',
              'service-flows.update',
              'service-flows.delete',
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

