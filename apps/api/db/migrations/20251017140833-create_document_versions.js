'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('document_versions', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      document_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'documents',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      version_number: {
        type: Sequelize.INTEGER,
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
        onDelete: 'RESTRICT',
      },
      uploaded_by_user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      upload_notes: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    // Add unique constraint for document_id + version_number
    await queryInterface.addConstraint('document_versions', {
      fields: ['document_id', 'version_number'],
      type: 'unique',
      name: 'document_versions_document_version_unique',
    });

    // Add indexes
    await queryInterface.addIndex('document_versions', ['document_id'], {
      name: 'document_versions_document_id_idx',
    });

    await queryInterface.addIndex('document_versions', ['storage_file_id'], {
      name: 'document_versions_storage_file_id_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('document_versions');
  },
};
