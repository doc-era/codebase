'use strict';

/**
 * Client portal phase 3: signing in the portal.
 *
 * - signature_request_signers.customer_id: a signer that is a customer of
 *   the organization (signs through the portal session).
 * - signature_auth_method gets 'portal_session'.
 * - customer_documents.portal_signed_version_id: the signed copy the client
 *   sees once the request they signed is completed.
 */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // ADD VALUE cannot share a transaction with statements that use the value.
    await queryInterface.sequelize.query(
      `ALTER TYPE signature_auth_method ADD VALUE IF NOT EXISTS 'portal_session';`,
    );

    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(
        'signature_request_signers',
        'customer_id',
        {
          type: Sequelize.UUID,
          allowNull: true,
          references: { model: 'customers', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL',
        },
        { transaction },
      );
      await queryInterface.addIndex(
        'signature_request_signers',
        ['customer_id'],
        {
          name: 'signature_request_signers_customer_id_idx',
          transaction,
        },
      );

      await queryInterface.addColumn(
        'customer_documents',
        'portal_signed_version_id',
        {
          type: Sequelize.UUID,
          allowNull: true,
          references: { model: 'signed_document_versions', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL',
        },
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeColumn(
        'customer_documents',
        'portal_signed_version_id',
        { transaction },
      );
      await queryInterface.removeIndex(
        'signature_request_signers',
        'signature_request_signers_customer_id_idx',
        { transaction },
      );
      await queryInterface.removeColumn(
        'signature_request_signers',
        'customer_id',
        {
          transaction,
        },
      );
    });
    // PostgreSQL cannot drop an enum value; 'portal_session' stays in the type.
  },
};
