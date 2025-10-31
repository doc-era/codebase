'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Add resolved_department_ids column to documents table
    await queryInterface.addColumn('documents', 'resolved_department_ids', {
      type: Sequelize.JSONB,
      allowNull: false,
      defaultValue: [],
      comment:
        'Cached array of department IDs that have access to this document. Empty array means visible to all organization members. Calculated automatically via RabbitMQ events.',
    });

    // Add resolved_department_ids column to document_folders table
    await queryInterface.addColumn(
      'document_folders',
      'resolved_department_ids',
      {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: [],
        comment:
          'Cached array of department IDs that have access to this folder. Empty array means visible to all organization members. Calculated automatically via RabbitMQ events.',
      },
    );

    // Create GIN index for documents.resolved_department_ids for efficient overlap queries
    await queryInterface.sequelize.query(`
      CREATE INDEX documents_resolved_dept_ids_idx 
      ON documents USING GIN (resolved_department_ids);
    `);

    // Create GIN index for document_folders.resolved_department_ids for efficient overlap queries
    await queryInterface.sequelize.query(`
      CREATE INDEX document_folders_resolved_dept_ids_idx 
      ON document_folders USING GIN (resolved_department_ids);
    `);
  },

  async down(queryInterface) {
    // Drop indexes
    await queryInterface.sequelize.query(
      'DROP INDEX IF EXISTS documents_resolved_dept_ids_idx;',
    );
    await queryInterface.sequelize.query(
      'DROP INDEX IF EXISTS document_folders_resolved_dept_ids_idx;',
    );

    // Remove columns
    await queryInterface.removeColumn('documents', 'resolved_department_ids');
    await queryInterface.removeColumn(
      'document_folders',
      'resolved_department_ids',
    );
  },
};
