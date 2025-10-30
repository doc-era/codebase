'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const documentTypesPermissions = [
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'document-types',
        action: 'create',
        name: 'document-types.create',
        description: 'Criar tipos de documento',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'document-types',
        action: 'read',
        name: 'document-types.read',
        description: 'Visualizar tipos de documento',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'document-types',
        action: 'update',
        name: 'document-types.update',
        description: 'Editar tipos de documento',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'document-types',
        action: 'delete',
        name: 'document-types.delete',
        description: 'Excluir tipos de documento',
        created_at: new Date(),
        updated_at: new Date(),
      },
    ];

    await queryInterface.bulkInsert(
      'organization_permissions',
      documentTypesPermissions,
    );

    // Add these permissions to Owner and Admin permission sets for all organizations
    const permissionIds = await queryInterface.sequelize.query(
      `SELECT id, name FROM organization_permissions WHERE name IN (
        'document-types.create', 'document-types.read', 'document-types.update', 'document-types.delete'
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
           'document-types.create', 'document-types.read', 'document-types.update', 'document-types.delete'
         )
       )`,
    );

    // Remove permissions
    await queryInterface.bulkDelete('organization_permissions', {
      name: [
        'document-types.create',
        'document-types.read',
        'document-types.update',
        'document-types.delete',
      ],
    });
  },
};
