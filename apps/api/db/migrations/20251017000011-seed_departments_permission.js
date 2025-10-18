const { randomUUID } = require('node:crypto');

module.exports = {
  up: async (queryInterface) => {
    const now = new Date();

    const permission = {
      id: randomUUID(),
      name: 'departments.manage',
      description: 'Gerenciar departamentos da organização',
      resource: 'departments',
      action: 'manage',
      created_at: now,
      updated_at: now,
    };

    await queryInterface.bulkInsert('organization_permissions', [permission]);
  },

  down: async (queryInterface) => {
    await queryInterface.bulkDelete('organization_permissions', {
      name: 'departments.manage',
    });
  },
};

