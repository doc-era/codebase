'use strict';

/**
 * Lets two consumers recognise a redelivered event (the outbox delivers at
 * least once):
 *  - signature_request_signers.signed_document_notified_version_id: the
 *    signed version a signer was emailed about ("documento pronto");
 *  - notifications.dedup_key (unique): the event a notification came from.
 *    Existing rows keep NULL (Postgres allows many NULLs in a unique index).
 */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn(
      'signature_request_signers',
      'signed_document_notified_version_id',
      { type: Sequelize.UUID, allowNull: true },
    );
    await queryInterface.addColumn('notifications', 'dedup_key', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
    // CONCURRENTLY: no write lock on notifications while it builds
    await queryInterface.addIndex('notifications', ['dedup_key'], {
      name: 'notifications_dedup_key_unique',
      unique: true,
      concurrently: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex(
      'notifications',
      'notifications_dedup_key_unique',
    );
    await queryInterface.removeColumn('notifications', 'dedup_key');
    await queryInterface.removeColumn(
      'signature_request_signers',
      'signed_document_notified_version_id',
    );
  },
};
