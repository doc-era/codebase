'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add document_version_id column
    await queryInterface.addColumn(
      'approval_workflows',
      'document_version_id',
      {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'document_versions',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
    );

    // Add index for document_version_id
    await queryInterface.addIndex(
      'approval_workflows',
      ['document_version_id'],
      {
        name: 'approval_workflows_document_version_id_idx',
      },
    );

    // Add composite index for document_id and document_version_id
    await queryInterface.addIndex(
      'approval_workflows',
      ['document_id', 'document_version_id'],
      {
        name: 'approval_workflows_document_version_composite_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    // Remove indexes
    await queryInterface.removeIndex(
      'approval_workflows',
      'approval_workflows_document_version_composite_idx',
    );
    await queryInterface.removeIndex(
      'approval_workflows',
      'approval_workflows_document_version_id_idx',
    );

    // Remove column
    await queryInterface.removeColumn(
      'approval_workflows',
      'document_version_id',
    );
  },
};


