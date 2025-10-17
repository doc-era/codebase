'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('organization_permissions', {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        allowNull: false,
      },
      name: {
        type: Sequelize.STRING(100),
        allowNull: false,
        unique: true,
      },
      description: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      resource: {
        type: Sequelize.STRING(50),
        allowNull: false,
      },
      action: {
        type: Sequelize.STRING(50),
        allowNull: false,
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
    });

    await queryInterface.addIndex('organization_permissions', ['name'], {
      unique: true,
      name: 'organization_permissions_name_unique',
    });

    await queryInterface.addIndex('organization_permissions', ['resource'], {
      name: 'organization_permissions_resource_idx',
    });

    await queryInterface.addIndex('organization_permissions', ['action'], {
      name: 'organization_permissions_action_idx',
    });
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('organization_permissions');
  },
};

