const { randomUUID } = require('node:crypto');

module.exports = {
  up: async (queryInterface) => {
    const now = new Date();

    // Define audit permissions
    const permissions = [
      {
        id: randomUUID(),
        name: 'audit.view',
        description: 'Visualizar logs de auditoria',
        resource: 'audit',
        action: 'view',
      },
      {
        id: randomUUID(),
        name: 'audit.export',
        description: 'Exportar logs de auditoria',
        resource: 'audit',
        action: 'export',
      },
      {
        id: randomUUID(),
        name: 'audit.security_alerts.view',
        description: 'Visualizar alertas de segurança',
        resource: 'audit',
        action: 'security_alerts.view',
      },
      {
        id: randomUUID(),
        name: 'audit.security_alerts.resolve',
        description: 'Resolver alertas de segurança',
        resource: 'audit',
        action: 'security_alerts.resolve',
      },
    ];

    await queryInterface.bulkInsert(
      'organization_permissions',
      permissions.map((p) => ({
        ...p,
        created_at: now,
        updated_at: now,
      })),
    );
  },

  down: async (queryInterface) => {
    await queryInterface.bulkDelete(
      'organization_permissions',
      {
        name: [
          'audit.view',
          'audit.export',
          'audit.security_alerts.view',
          'audit.security_alerts.resolve',
        ],
      },
      {},
    );
  },
};
