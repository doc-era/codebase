'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('signed_document_versions', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        primaryKey: true,
        allowNull: false,
      },
      signature_request_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'signature_requests',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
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
      original_version_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'document_versions',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
        comment: 'Original document version that was signed',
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
        comment: 'Storage file containing the signed PDF',
      },
      document_hash: {
        type: Sequelize.STRING(64),
        allowNull: false,
        comment: 'SHA-256 hash of the signed document for integrity validation',
      },
      hash_algorithm: {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'SHA-256',
        comment: 'Algorithm used to generate the hash',
      },
      signatures_count: {
        type: Sequelize.INTEGER,
        allowNull: false,
        comment: 'Number of signatures embedded in this document',
      },
      metadata: {
        type: Sequelize.JSONB,
        allowNull: true,
        comment: 'Additional metadata about the signed document',
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    // Add indexes
    await queryInterface.addIndex('signed_document_versions', ['signature_request_id'], {
      name: 'signed_document_versions_request_id_idx',
      unique: true, // Each signature request produces one signed version
    });

    await queryInterface.addIndex('signed_document_versions', ['document_id'], {
      name: 'signed_document_versions_document_id_idx',
    });

    await queryInterface.addIndex('signed_document_versions', ['original_version_id'], {
      name: 'signed_document_versions_original_version_idx',
    });

    await queryInterface.addIndex('signed_document_versions', ['storage_file_id'], {
      name: 'signed_document_versions_storage_file_idx',
    });

    await queryInterface.addIndex('signed_document_versions', ['document_hash'], {
      name: 'signed_document_versions_hash_idx',
    });

    await queryInterface.addIndex('signed_document_versions', ['created_at'], {
      name: 'signed_document_versions_created_at_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('signed_document_versions');
  },
};

