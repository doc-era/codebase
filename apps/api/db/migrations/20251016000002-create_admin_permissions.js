module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Create admin_permissions table
      await queryInterface.createTable(
        'admin_permissions',
        {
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
            validate: {
              len: [3, 100],
            },
          },
          description: {
            type: Sequelize.STRING(255),
            allowNull: false,
            validate: {
              len: [3, 255],
            },
          },
          resource: {
            type: Sequelize.STRING(50),
            allowNull: false,
            validate: {
              len: [2, 50],
            },
          },
          action: {
            type: Sequelize.STRING(50),
            allowNull: false,
            validate: {
              len: [2, 50],
            },
          },
          createdAt: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            field: 'created_at',
          },
          updatedAt: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            field: 'updated_at',
          },
        },
        {
          transaction,
          comment: 'Admin permissions table for granular access control',
        },
      );

      // Create indexes
      await queryInterface.addIndex('admin_permissions', ['name'], {
        unique: true,
        name: 'admin_permissions_name_unique',
        transaction,
      });

      await queryInterface.addIndex('admin_permissions', ['resource'], {
        name: 'admin_permissions_resource_idx',
        transaction,
      });

      await queryInterface.addIndex('admin_permissions', ['action'], {
        name: 'admin_permissions_action_idx',
        transaction,
      });
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Drop indexes first
      await queryInterface.removeIndex(
        'admin_permissions',
        'admin_permissions_name_unique',
        { transaction },
      );
      await queryInterface.removeIndex(
        'admin_permissions',
        'admin_permissions_resource_idx',
        { transaction },
      );
      await queryInterface.removeIndex(
        'admin_permissions',
        'admin_permissions_action_idx',
        { transaction },
      );

      // Drop the table
      await queryInterface.dropTable('admin_permissions', { transaction });
    });
  },
};
