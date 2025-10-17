'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('instagram_credentials', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        unique: true,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      instagram_user_id: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      instagram_username: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      access_token: {
        type: Sequelize.TEXT,
        allowNull: false,
        comment: 'Encrypted token',
      },
      token_expires_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      facebook_page_id: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      facebook_page_name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      scopes: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: [],
        comment: 'Array of granted permissions',
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      last_refresh_at: {
        type: Sequelize.DATE,
        allowNull: true,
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

    // Add index on user_id (already unique)
    await queryInterface.addIndex('instagram_credentials', ['user_id'], {
      unique: true,
      name: 'instagram_credentials_user_id_unique',
    });

    // Add index on instagram_user_id for faster lookups
    await queryInterface.addIndex(
      'instagram_credentials',
      ['instagram_user_id'],
      {
        name: 'instagram_credentials_instagram_user_id_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('instagram_credentials');
  },
};
