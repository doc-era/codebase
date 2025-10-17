module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Create admin_permission_sets table
      await queryInterface.createTable(
        'admin_permission_sets',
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
          isActive: {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: true,
            field: 'is_active',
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
          deletedAt: {
            type: Sequelize.DATE,
            allowNull: true,
            field: 'deleted_at',
          },
        },
        {
          transaction,
          comment: 'Admin permission sets (roles) for grouping permissions',
        },
      );

      // Create indexes
      await queryInterface.addIndex('admin_permission_sets', ['name'], {
        unique: true,
        name: 'admin_permission_sets_name_unique',
        transaction,
      });

      await queryInterface.addIndex('admin_permission_sets', ['is_active'], {
        name: 'admin_permission_sets_is_active_idx',
        transaction,
      });
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Drop indexes first
      await queryInterface.removeIndex(
        'admin_permission_sets',
        'admin_permission_sets_name_unique',
        { transaction },
      );
      await queryInterface.removeIndex(
        'admin_permission_sets',
        'admin_permission_sets_is_active_idx',
        { transaction },
      );

      // Drop the table
      await queryInterface.dropTable('admin_permission_sets', { transaction });
    });
  },
};
