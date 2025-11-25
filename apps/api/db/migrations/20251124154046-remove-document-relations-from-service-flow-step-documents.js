'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Remove indexes first
    await queryInterface.removeIndex(
      'service_flow_step_documents',
      'service_flow_step_documents_document_version_id_idx',
    );
    await queryInterface.removeIndex(
      'service_flow_step_documents',
      'service_flow_step_documents_document_type_id_idx',
    );

    // Remove columns (constraints will be removed automatically)
    await queryInterface.removeColumn(
      'service_flow_step_documents',
      'document_version_id',
    );
    await queryInterface.removeColumn(
      'service_flow_step_documents',
      'document_type_id',
    );
  },

  async down(queryInterface, Sequelize) {
    // Add columns back
    await queryInterface.addColumn(
      'service_flow_step_documents',
      'document_version_id',
      {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'document_versions',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
    );

    await queryInterface.addColumn(
      'service_flow_step_documents',
      'document_type_id',
      {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'document_types',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
    );

    // Add indexes back
    await queryInterface.addIndex(
      'service_flow_step_documents',
      ['document_version_id'],
      {
        name: 'service_flow_step_documents_document_version_id_idx',
      },
    );

    await queryInterface.addIndex(
      'service_flow_step_documents',
      ['document_type_id'],
      {
        name: 'service_flow_step_documents_document_type_id_idx',
      },
    );
  },
};
