'use strict';

/**
 * Binds every biometric verification to the subject it was generated for
 * (an external signer or an organization member) and records when it was
 * attached, so a completed verification cannot be attached to someone else
 * or reused.
 *
 * Existing rows stay unbound: the attach endpoints reject them, so anyone
 * mid-flow simply generates a new QR code.
 */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn(
      'biometric_verifications',
      'signature_request_signer_id',
      {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'signature_request_signers', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
    );
    await queryInterface.addColumn(
      'biometric_verifications',
      'organization_member_id',
      {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'organization_members', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
    );
    await queryInterface.addColumn('biometric_verifications', 'consumed_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });

    await queryInterface.addIndex(
      'biometric_verifications',
      ['signature_request_signer_id'],
      { name: 'biometric_verifications_signer_idx' },
    );
    await queryInterface.addIndex(
      'biometric_verifications',
      ['organization_member_id'],
      { name: 'biometric_verifications_member_idx' },
    );
  },

  async down(queryInterface) {
    await queryInterface.removeIndex(
      'biometric_verifications',
      'biometric_verifications_member_idx',
    );
    await queryInterface.removeIndex(
      'biometric_verifications',
      'biometric_verifications_signer_idx',
    );
    await queryInterface.removeColumn('biometric_verifications', 'consumed_at');
    await queryInterface.removeColumn(
      'biometric_verifications',
      'organization_member_id',
    );
    await queryInterface.removeColumn(
      'biometric_verifications',
      'signature_request_signer_id',
    );
  },
};
