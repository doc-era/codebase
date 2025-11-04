'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const signerPermissions = [
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'document_signer',
        action: 'create_request',
        name: 'document_signer.create_request',
        description: 'Criar solicitações de assinatura de documentos',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'document_signer',
        action: 'view',
        name: 'document_signer.view',
        description: 'Visualizar solicitações de assinatura',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'document_signer',
        action: 'cancel',
        name: 'document_signer.cancel',
        description: 'Cancelar solicitações de assinatura',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: Sequelize.literal('uuid_generate_v4()'),
        resource: 'document_signer',
        action: 'sign',
        name: 'document_signer.sign',
        description: 'Assinar documentos',
        created_at: new Date(),
        updated_at: new Date(),
      },
    ];

    await queryInterface.bulkInsert(
      'organization_permissions',
      signerPermissions,
    );

    // Add these permissions to Owner and Admin permission sets for all organizations
    const permissionIds = await queryInterface.sequelize.query(
      `SELECT id, name FROM organization_permissions WHERE name IN (
        'document_signer.create_request',
        'document_signer.view',
        'document_signer.cancel',
        'document_signer.sign'
      )`,
      { type: Sequelize.QueryTypes.SELECT },
    );

    const permissionSets = await queryInterface.sequelize.query(
      `SELECT id, name FROM organization_permission_sets WHERE name IN ('Proprietário', 'Administrador', 'Colaborador')`,
      { type: Sequelize.QueryTypes.SELECT },
    );

    const permissionSetPermissions = [];
    for (const permissionSet of permissionSets) {
      for (const permission of permissionIds) {
        // Give all permissions to Owner and Admin, only sign permission to Colaborador
        if (
          permissionSet.name === 'Colaborador' &&
          permission.name !== 'document_signer.sign' &&
          permission.name !== 'document_signer.view'
        ) {
          continue;
        }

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
           'document_signer.create_request',
           'document_signer.view',
           'document_signer.cancel',
           'document_signer.sign'
         )
       )`,
    );

    // Remove permissions
    await queryInterface.bulkDelete('organization_permissions', {
      name: [
        'document_signer.create_request',
        'document_signer.view',
        'document_signer.cancel',
        'document_signer.sign',
      ],
    });
  },
};

