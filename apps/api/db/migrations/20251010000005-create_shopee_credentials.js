module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Enable UUID extension if not already enabled
      await queryInterface.sequelize.query(
        'CREATE EXTENSION IF NOT EXISTS "uuid-ossp";',
        { transaction },
      );

      await queryInterface.createTable(
        'shopee_credentials',
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            defaultValue: Sequelize.literal('uuid_generate_v4()'),
            allowNull: false,
          },
          userId: {
            type: Sequelize.UUID,
            allowNull: false,
            field: 'user_id',
            references: {
              model: 'users',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
          },
          appId: {
            type: Sequelize.STRING(255),
            allowNull: false,
            field: 'app_id',
            validate: {
              notEmpty: true,
            },
          },
          appSecret: {
            type: Sequelize.STRING(255),
            allowNull: false,
            field: 'app_secret',
            validate: {
              notEmpty: true,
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
          comment: 'Shopee API credentials for users',
        },
      );

      // Create indexes for better performance
      await queryInterface.addIndex('shopee_credentials', ['user_id'], {
        unique: true,
        name: 'shopee_credentials_user_id_unique',
        transaction,
      });

      await queryInterface.addIndex('shopee_credentials', ['created_at'], {
        name: 'shopee_credentials_created_at_idx',
        transaction,
      });
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Drop indexes first
      await queryInterface.removeIndex(
        'shopee_credentials',
        'shopee_credentials_user_id_unique',
        {
          transaction,
        },
      );
      await queryInterface.removeIndex(
        'shopee_credentials',
        'shopee_credentials_created_at_idx',
        {
          transaction,
        },
      );

      // Drop the table
      await queryInterface.dropTable('shopee_credentials', { transaction });
    });
  },
};
