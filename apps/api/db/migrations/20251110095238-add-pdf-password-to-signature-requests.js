'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add pdf_password column to signature_requests table
    await queryInterface.addColumn('signature_requests', 'pdf_password', {
      type: Sequelize.TEXT,
      allowNull: true,
      comment: 'Password for protected PDF documents (stored encrypted)',
    });
  },

  async down(queryInterface, Sequelize) {
    // Remove pdf_password column
    await queryInterface.removeColumn('signature_requests', 'pdf_password');
  },
};
