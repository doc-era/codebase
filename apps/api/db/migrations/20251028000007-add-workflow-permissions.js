'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const workflowPermissions = [
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'workflows',
        action: 'create',
        name: 'workflows.create',
        description: 'Criar políticas de aprovação',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'workflows',
        action: 'read',
        name: 'workflows.read',
        description: 'Visualizar políticas de aprovação',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'workflows',
        action: 'update',
        name: 'workflows.update',
        description: 'Editar políticas de aprovação',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'workflows',
        action: 'delete',
        name: 'workflows.delete',
        description: 'Excluir políticas de aprovação',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'roles',
        action: 'create',
        name: 'roles.create',
        description: 'Criar cargos organizacionais',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'roles',
        action: 'read',
        name: 'roles.read',
        description: 'Visualizar cargos',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'roles',
        action: 'update',
        name: 'roles.update',
        description: 'Editar cargos',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'roles',
        action: 'delete',
        name: 'roles.delete',
        description: 'Excluir cargos',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'roles',
        action: 'assign',
        name: 'roles.assign',
        description: 'Atribuir cargos a membros',
        created_at: new Date(),
        updated_at: new Date(),
      },
    ];

    await queryInterface.bulkInsert(
      'organization_permissions',
      workflowPermissions,
    );

    // Add these permissions to Owner and Admin permission sets for all organizations
    const permissionIds = await queryInterface.sequelize.query(
      `SELECT id, name FROM organization_permissions WHERE name IN (
        'workflows.create', 'workflows.read', 'workflows.update', 'workflows.delete',
        'roles.create', 'roles.read', 'roles.update', 'roles.delete', 'roles.assign'
      )`,
      { type: Sequelize.QueryTypes.SELECT },
    );

    const permissionSets = await queryInterface.sequelize.query(
      `SELECT id, name FROM organization_permission_sets WHERE name IN ('Proprietário', 'Administrador')`,
      { type: Sequelize.QueryTypes.SELECT },
    );

    const permissionSetPermissions = [];
    for (const permissionSet of permissionSets) {
      for (const permission of permissionIds) {
        permissionSetPermissions.push({
          id: Sequelize.literal('uuid_generate_v4()'),
          permission_set_id: permissionSet.id,
          permission_id: permission.id,
          created_at: new Date(),
          updated_at: new Date(),
        });
      }
    }

    if (permissionSetPermissions.length > 0) {
      await queryInterface.bulkInsert(
        'organization_permission_set_permissions',
        permissionSetPermissions,
      );
    }
  },

  async down(queryInterface, Sequelize) {
    // Remove permissions from permission sets
    await queryInterface.sequelize.query(
      `DELETE FROM organization_permission_set_permissions
       WHERE permission_id IN (
         SELECT id FROM organization_permissions
         WHERE name IN (
           'workflows.create', 'workflows.read', 'workflows.update', 'workflows.delete',
           'roles.create', 'roles.read', 'roles.update', 'roles.delete', 'roles.assign'
         )
       )`,
    );

    // Remove permissions
    await queryInterface.bulkDelete('organization_permissions', {
      name: [
        'workflows.create',
        'workflows.read',
        'workflows.update',
        'workflows.delete',
        'roles.create',
        'roles.read',
        'roles.update',
        'roles.delete',
        'roles.assign',
      ],
    });
  },
};
