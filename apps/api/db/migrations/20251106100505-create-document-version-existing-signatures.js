'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('document_version_existing_signatures', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal('uuid_generate_v4()'),
        primaryKey: true,
        allowNull: false,
      },
      document_version_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'document_versions',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
        comment: 'Reference to the document version this signature was found in',
      },
      signer_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
        comment: 'Name of the person or entity that signed the document',
      },
      signer_organization: {
        type: Sequelize.STRING(255),
        allowNull: true,
        comment: 'Organization of the signer',
      },
      signing_time: {
        type: Sequelize.DATE,
        allowNull: true,
        comment: 'Timestamp when the document was signed',
      },
      certificate_issuer: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Certificate authority that issued the signing certificate',
      },
      certificate_serial_number: {
        type: Sequelize.STRING(255),
        allowNull: true,
        comment: 'Serial number of the signing certificate',
      },
      certificate_valid_from: {
        type: Sequelize.DATE,
        allowNull: true,
        comment: 'Certificate validity start date',
      },
      certificate_valid_to: {
        type: Sequelize.DATE,
        allowNull: true,
        comment: 'Certificate validity end date',
      },
      signature_reason: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Reason for signing provided by the signer',
      },
      signature_location: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Location where the document was signed',
      },
      signature_contact_info: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Contact information of the signer',
      },
      signature_field_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
        comment: 'Name of the PDF form field containing the signature',
      },
      metadata: {
        type: Sequelize.JSONB,
        allowNull: true,
        comment: 'Additional raw signature data and metadata',
      },
      extraction_error: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Error message if signature extraction partially failed',
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    // Add indexes
    await queryInterface.addIndex(
      'document_version_existing_signatures',
      ['document_version_id'],
      {
        name: 'document_version_existing_signatures_version_id_idx',
      },
    );

    await queryInterface.addIndex(
      'document_version_existing_signatures',
      ['created_at'],
      {
        name: 'document_version_existing_signatures_created_at_idx',
      },
    );

    await queryInterface.addIndex(
      'document_version_existing_signatures',
      ['signing_time'],
      {
        name: 'document_version_existing_signatures_signing_time_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('document_version_existing_signatures');
  },
};

