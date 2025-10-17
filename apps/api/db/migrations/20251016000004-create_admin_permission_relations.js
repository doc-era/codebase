module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Create admins_permission_sets join table
      await queryInterface.createTable(
        'admins_permission_sets',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
            allowNull: false,
          },
          adminId: {
            type: Sequelize.UUID,
            allowNull: false,
            field: 'admin_id',
            references: {
              model: 'admins',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
          },
          permissionSetId: {
            type: Sequelize.UUID,
            allowNull: false,
            field: 'permission_set_id',
            references: {
              model: 'admin_permission_sets',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
          },
          createdAt: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            field: 'created_at',
          },
        },
        {
          transaction,
          comment: 'Join table for admins and permission sets (many-to-many)',
        },
      );

      // Create composite unique index
      await queryInterface.addIndex(
        'admins_permission_sets',
        ['admin_id', 'permission_set_id'],
        {
          unique: true,
          name: 'admins_permission_sets_unique',
          transaction,
        },
      );

      // Create admin_permission_sets_permissions join table
      await queryInterface.createTable(
        'admin_permission_sets_permissions',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
            allowNull: false,
          },
          permissionSetId: {
            type: Sequelize.UUID,
            allowNull: false,
            field: 'permission_set_id',
            references: {
              model: 'admin_permission_sets',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
          },
          permissionId: {
            type: Sequelize.UUID,
            allowNull: false,
            field: 'permission_id',
            references: {
              model: 'admin_permissions',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
          },
          createdAt: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            field: 'created_at',
          },
        },
        {
          transaction,
          comment:
            'Join table for permission sets and permissions (many-to-many)',
        },
      );

      // Create composite unique index
      await queryInterface.addIndex(
        'admin_permission_sets_permissions',
        ['permission_set_id', 'permission_id'],
        {
          unique: true,
          name: 'admin_permission_sets_permissions_unique',
          transaction,
        },
      );
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Drop admin_permission_sets_permissions table
      await queryInterface.removeIndex(
        'admin_permission_sets_permissions',
        'admin_permission_sets_permissions_unique',
        { transaction },
      );
      await queryInterface.dropTable('admin_permission_sets_permissions', {
        transaction,
      });

      // Drop admins_permission_sets table
      await queryInterface.removeIndex(
        'admins_permission_sets',
        'admins_permission_sets_unique',
        { transaction },
      );
      await queryInterface.dropTable('admins_permission_sets', { transaction });
    });
  },
};
