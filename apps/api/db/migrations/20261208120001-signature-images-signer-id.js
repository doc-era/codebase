'use strict';

/**
 * Records which external signer created a signature image so a signer can
 * only sign with an image they created themselves.
 *
 * Existing images stay unowned (NULL); an external signer who uploaded an
 * image before this migration and has not signed yet has to create it again.
 */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('signature_images', 'signer_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: { model: 'signature_request_signers', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });
    await queryInterface.addIndex('signature_images', ['signer_id'], {
      name: 'signature_images_signer_id_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex(
      'signature_images',
      'signature_images_signer_id_idx',
    );
    await queryInterface.removeColumn('signature_images', 'signer_id');
  },
};
