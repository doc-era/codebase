'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Create enum for signature image type
    await queryInterface.sequelize.query(`
      CREATE TYPE signature_image_type AS ENUM (
        'text',
        'upload',
        'draw'
      );
    `);

    await queryInterface.createTable('signature_images', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        primaryKey: true,
        allowNull: false,
      },
      storage_file_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'storage_files',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      type: {
        type: 'signature_image_type',
        allowNull: false,
      },
      metadata: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {},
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

    // Add indexes
    await queryInterface.addIndex('signature_images', ['storage_file_id'], {
      name: 'signature_images_storage_file_id_idx',
    });

    await queryInterface.addIndex('signature_images', ['type'], {
      name: 'signature_images_type_idx',
    });

    await queryInterface.addIndex('signature_images', ['created_at'], {
      name: 'signature_images_created_at_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('signature_images');
    await queryInterface.sequelize.query(`
      DROP TYPE IF EXISTS signature_image_type;
    `);
  },
};
