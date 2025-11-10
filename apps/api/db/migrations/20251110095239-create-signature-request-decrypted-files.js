'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('signature_request_decrypted_files', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        primaryKey: true,
        allowNull: false,
      },
      signature_request_id: {
        type: Sequelize.UUID,
        allowNull: false,
        unique: true,
        references: {
          model: 'signature_requests',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      original_version_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'document_versions',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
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
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    // Add unique index on signature_request_id
    await queryInterface.addIndex(
      'signature_request_decrypted_files',
      ['signature_request_id'],
      {
        unique: true,
        name: 'signature_request_decrypted_files_request_id_unique',
      },
    );

    // Add index on storage_file_id for faster lookups
    await queryInterface.addIndex(
      'signature_request_decrypted_files',
      ['storage_file_id'],
      {
        name: 'signature_request_decrypted_files_storage_file_id_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('signature_request_decrypted_files');
  },
};
