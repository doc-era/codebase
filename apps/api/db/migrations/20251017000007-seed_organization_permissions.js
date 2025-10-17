const { randomUUID } = require('node:crypto');

module.exports = {
  up: async (queryInterface) => {
    const now = new Date();

    // Define APENAS permissions globais (catálogo)
    // Permission sets serão criados por organização no RegisterUseCase
    const permissions = [
      {
        id: randomUUID(),
        name: 'members.view',
        description: 'Visualizar membros da organização',
        resource: 'members',
        action: 'view',
      },
      {
        id: randomUUID(),
        name: 'members.invite',
        description: 'Convidar novos membros para a organização',
        resource: 'members',
        action: 'invite',
      },
      {
        id: randomUUID(),
        name: 'members.edit',
        description: 'Editar detalhes e permissões dos membros',
        resource: 'members',
        action: 'edit',
      },
      {
        id: randomUUID(),
        name: 'members.remove',
        description: 'Remover membros da organização',
        resource: 'members',
        action: 'remove',
      },
      {
        id: randomUUID(),
        name: 'settings.view',
        description: 'Visualizar configurações da organização',
        resource: 'settings',
        action: 'view',
      },
      {
        id: randomUUID(),
        name: 'settings.edit',
        description: 'Editar configurações da organização',
        resource: 'settings',
        action: 'edit',
      },
      {
        id: randomUUID(),
        name: 'billing.view',
        description: 'Visualizar informações de faturamento',
        resource: 'billing',
        action: 'view',
      },
      {
        id: randomUUID(),
        name: 'billing.manage',
        description: 'Gerenciar faturamento e assinaturas',
        resource: 'billing',
        action: 'manage',
      },
      {
        id: randomUUID(),
        name: 'permissions.manage',
        description: 'Gerenciar conjuntos de permissões',
        resource: 'permissions',
        action: 'manage',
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

    // NÃO criar permission sets aqui!
    // Eles serão criados automaticamente para cada organização no RegisterUseCase
  },

  down: async (queryInterface) => {
    await queryInterface.bulkDelete('organization_permissions', null, {});
  },
};
