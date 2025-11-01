'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add signature positioning columns to signature_request_signers table
    await queryInterface.addColumn('signature_request_signers', 'signature_page_number', {
      type: Sequelize.INTEGER,
      allowNull: true,
      comment: 'Page number where the signature should be placed (1-indexed). NULL means default behavior (footer of all pages).',
    });

    await queryInterface.addColumn('signature_request_signers', 'signature_position_x', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: true,
      comment: 'X coordinate in PDF points for signature placement. NULL means default behavior.',
    });

    await queryInterface.addColumn('signature_request_signers', 'signature_position_y', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Y coordinate in PDF points for signature placement. NULL means default behavior.',
    });

    await queryInterface.addColumn('signature_request_signers', 'signature_width', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: true,
      defaultValue: 200,
      comment: 'Width of the signature box in PDF points. Default: 200.',
    });

    await queryInterface.addColumn('signature_request_signers', 'signature_height', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: true,
      defaultValue: 80,
      comment: 'Height of the signature box in PDF points. Default: 80.',
    });
  },

  async down(queryInterface, Sequelize) {
    // Remove signature positioning columns
    await queryInterface.removeColumn('signature_request_signers', 'signature_page_number');
    await queryInterface.removeColumn('signature_request_signers', 'signature_position_x');
    await queryInterface.removeColumn('signature_request_signers', 'signature_position_y');
    await queryInterface.removeColumn('signature_request_signers', 'signature_width');
    await queryInterface.removeColumn('signature_request_signers', 'signature_height');
  },
};

