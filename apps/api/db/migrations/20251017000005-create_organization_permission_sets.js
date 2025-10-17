'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('organization_permission_sets', {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        allowNull: false,
      },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'organizations',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      description: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    // Nome único POR ORGANIZAÇÃO
    await queryInterface.addConstraint('organization_permission_sets', {
      fields: ['organization_id', 'name'],
      type: 'unique',
      name: 'organization_permission_sets_org_name_unique',
    });

    await queryInterface.addIndex(
      'organization_permission_sets',
      ['organization_id'],
      {
        name: 'organization_permission_sets_organization_id_idx',
      },
    );

    await queryInterface.addIndex(
      'organization_permission_sets',
      ['is_active'],
      {
        name: 'organization_permission_sets_is_active_idx',
      },
    );
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('organization_permission_sets');
  },
};

