'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Step 1: Add column as nullable
    await queryInterface.addColumn(
      'signed_document_versions',
      'visual_document_hash',
      {
        type: Sequelize.STRING(64),
        allowNull: true,
        comment:
          'SHA-256 hash displayed in the PDF document before digital signature',
      },
    );

    // Step 2: Update existing rows to use the same value as document_hash as placeholder
    await queryInterface.sequelize.query(
      `UPDATE signed_document_versions SET visual_document_hash = document_hash WHERE visual_document_hash IS NULL`,
    );

    // Step 3: Change column to NOT NULL
    await queryInterface.changeColumn(
      'signed_document_versions',
      'visual_document_hash',
      {
        type: Sequelize.STRING(64),
        allowNull: false,
        comment:
          'SHA-256 hash displayed in the PDF document before digital signature',
      },
    );

    // Step 4: Add index
    await queryInterface.addIndex(
      'signed_document_versions',
      ['visual_document_hash'],
      {
        name: 'signed_document_versions_visual_hash_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex(
      'signed_document_versions',
      'signed_document_versions_visual_hash_idx',
    );
    await queryInterface.removeColumn(
      'signed_document_versions',
      'visual_document_hash',
    );
  },
};
