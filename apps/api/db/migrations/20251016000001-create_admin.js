module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Create admins table
      await queryInterface.createTable(
        'admins',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
            allowNull: false,
          },
          email: {
            type: Sequelize.STRING(255),
            allowNull: false,
            unique: true,
            validate: {
              isEmail: true,
            },
          },
          password: {
            type: Sequelize.STRING(255),
            allowNull: false,
            comment: 'Hashed password using bcrypt',
          },
          firstName: {
            type: Sequelize.STRING(100),
            allowNull: false,
            field: 'first_name',
            validate: {
              len: [2, 100],
            },
          },
          lastName: {
            type: Sequelize.STRING(100),
            allowNull: false,
            field: 'last_name',
            validate: {
              len: [2, 100],
            },
          },
          isActive: {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: true,
            field: 'is_active',
          },
          lastLoginAt: {
            type: Sequelize.DATE,
            allowNull: true,
            field: 'last_login_at',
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
          comment: 'Admins table for admin authentication and management',
        },
      );

      // Create indexes for better performance
      await queryInterface.addIndex('admins', ['email'], {
        unique: true,
        name: 'admins_email_unique',
        transaction,
      });

      await queryInterface.addIndex('admins', ['is_active'], {
        name: 'admins_is_active_idx',
        transaction,
      });

      await queryInterface.addIndex('admins', ['created_at'], {
        name: 'admins_created_at_idx',
        transaction,
      });
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Drop indexes first
      await queryInterface.removeIndex('admins', 'admins_email_unique', {
        transaction,
      });
      await queryInterface.removeIndex('admins', 'admins_is_active_idx', {
        transaction,
      });
      await queryInterface.removeIndex('admins', 'admins_created_at_idx', {
        transaction,
      });

      // Drop the table
      await queryInterface.dropTable('admins', { transaction });
    });
  },
};
