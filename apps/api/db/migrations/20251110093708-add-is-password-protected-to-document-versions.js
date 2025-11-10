'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add is_password_protected column to document_versions table
    await queryInterface.addColumn(
      'document_versions',
      'is_password_protected',
      {
        type: Sequelize.BOOLEAN,
        allowNull: true,
        defaultValue: false,
        comment: 'Indicates if the PDF document is password-protected',
      },
    );

    // Add index for faster queries on protected documents
    await queryInterface.addIndex(
      'document_versions',
      ['is_password_protected'],
      {
        name: 'document_versions_is_password_protected_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    // Remove index first
    await queryInterface.removeIndex(
      'document_versions',
      'document_versions_is_password_protected_idx',
    );

    // Remove column
    await queryInterface.removeColumn(
      'document_versions',
      'is_password_protected',
    );
  },
};
