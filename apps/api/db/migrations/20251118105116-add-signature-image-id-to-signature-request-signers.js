'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn(
      'signature_request_signers',
      'signature_image_id',
      {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'signature_images',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
    );

    // Add index for performance
    await queryInterface.addIndex(
      'signature_request_signers',
      ['signature_image_id'],
      {
        name: 'signature_request_signers_signature_image_id_idx',
      },
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex(
      'signature_request_signers',
      'signature_request_signers_signature_image_id_idx',
    );
    await queryInterface.removeColumn(
      'signature_request_signers',
      'signature_image_id',
    );
  },
};
